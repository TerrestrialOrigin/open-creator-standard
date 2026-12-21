/**
 * The drift check against the real filesystem: the committed schema files must equal a fresh generation, the real
 * check script (run as a child process) reports drift in a temporary copy of `schema/0.2` by exit code and file name,
 * and the filesystem seam treats a missing directory as empty without creating it. No mocks and no fakes; the
 * in-memory drift scenarios are unit tests in `scripts/lib/schemaDrift.test.ts`.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { nodeSchemaDirectory } from '../../scripts/lib/schemaDirectory.js';
import { describeDrift, findSchemaDrift, hasDrift } from '../../scripts/lib/schemaDrift.js';
import { isJsonObject, PACKAGE_ROOT, readJsonFile, SCHEMA_DIRECTORY } from './support/conformanceSupport.js';

const NO_DRIFT = { changed: [], missing: [], unexpected: [] };
const CHECK_SCRIPT_PATH = join(PACKAGE_ROOT, 'scripts', 'check-json-schema.ts');
const TSX_CLI_PATH = createRequire(import.meta.url).resolve('tsx/cli');
/** The child process is killed after this long, so a hung script fails the test instead of stalling the run. */
const CHECK_SCRIPT_TIMEOUT_MS = 60_000;
/** Vitest's own limit for a test that runs the script, a little longer than the child's timeout. */
const CHILD_PROCESS_TEST_TIMEOUT_MS = CHECK_SCRIPT_TIMEOUT_MS + 10_000;

interface ScriptOutcome {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

const temporaryDirectories: string[] = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

/** A new, empty temporary directory that is removed after the test. */
function createTemporaryDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), 'ocs-schema-'));
  temporaryDirectories.push(directory);
  return directory;
}

/** A temporary copy of the committed `schema/0.2` files, removed after the test. */
function copyOfCommittedSchemas(): string {
  const directory = createTemporaryDirectory();
  cpSync(SCHEMA_DIRECTORY, directory, { recursive: true });
  return directory;
}

/** Rewrites one schema file of a directory with a hand edit to its description, as if it had been edited directly. */
function editSchemaFileByHand(directory: string, fileName: string): void {
  const path = join(directory, fileName);
  const schema = readJsonFile(path);
  if (!isJsonObject(schema)) {
    throw new Error(`${path} does not contain a JSON object.`);
  }
  writeFileSync(path, `${JSON.stringify({ ...schema, description: 'Edited by hand.' }, null, 2)}\n`, 'utf8');
}

/** Runs `scripts/check-json-schema.ts` against a directory with the package's tsx, without a shell, and waits for it. */
function runCheckScript(directory: string): ScriptOutcome {
  const result = spawnSync(process.execPath, [TSX_CLI_PATH, CHECK_SCRIPT_PATH, directory], {
    cwd: PACKAGE_ROOT,
    encoding: 'utf8',
    timeout: CHECK_SCRIPT_TIMEOUT_MS,
  });
  if (result.error !== undefined) {
    throw new Error(`The check script could not run: ${result.error.message}`);
  }
  if (result.status === null) {
    throw new Error(`The check script was ended by ${result.signal ?? 'an unknown signal'}.\nstderr:\n${result.stderr}`);
  }
  return { exitCode: result.status, stdout: result.stdout, stderr: result.stderr };
}

function describeOutcome(outcome: ScriptOutcome): string {
  return `exit code ${outcome.exitCode}\nstdout:\n${outcome.stdout}\nstderr:\n${outcome.stderr}`;
}

describe('JSON Schema drift check on the committed files', () => {
  it('finds no drift between the committed schema/0.2 files and a fresh generation', () => {
    const drift = findSchemaDrift(nodeSchemaDirectory(SCHEMA_DIRECTORY));
    expect(drift, `Run npm run generate:schema. Drift:\n${describeDrift(drift)}`).toEqual(NO_DRIFT);
    expect(hasDrift(drift)).toBe(false);
  });
});

describe('scripts/check-json-schema.ts run as a child process', () => {
  it('exits 0 and reports a match for an untouched copy of schema/0.2', { timeout: CHILD_PROCESS_TEST_TIMEOUT_MS }, () => {
    const directory = copyOfCommittedSchemas();
    const outcome = runCheckScript(directory);
    expect(outcome.exitCode, describeOutcome(outcome)).toBe(0);
    expect(outcome.stdout).toContain(`JSON Schema files in ${directory} match the reference schemas.`);
  });

  it('exits 1 and names a file that was edited by hand', { timeout: CHILD_PROCESS_TEST_TIMEOUT_MS }, () => {
    const directory = copyOfCommittedSchemas();
    editSchemaFileByHand(directory, 'creator.schema.json');
    const outcome = runCheckScript(directory);
    expect(outcome.exitCode, describeOutcome(outcome)).toBe(1);
    expect(outcome.stderr).toMatch(/changed:\s+creator\.schema\.json/);
  });

  it('exits 1 and names a file that was deleted', { timeout: CHILD_PROCESS_TEST_TIMEOUT_MS }, () => {
    const directory = copyOfCommittedSchemas();
    unlinkSync(join(directory, 'listing.schema.json'));
    const outcome = runCheckScript(directory);
    expect(outcome.exitCode, describeOutcome(outcome)).toBe(1);
    expect(outcome.stderr).toMatch(/missing:\s+listing\.schema\.json/);
  });
});

describe('nodeSchemaDirectory', () => {
  it('lists no files for a directory that does not exist, and does not create it', () => {
    const missingDirectory = join(createTemporaryDirectory(), 'does-not-exist');
    expect(nodeSchemaDirectory(missingDirectory).listJsonFiles()).toEqual([]);
    expect(existsSync(missingDirectory)).toBe(false);
  });
});
