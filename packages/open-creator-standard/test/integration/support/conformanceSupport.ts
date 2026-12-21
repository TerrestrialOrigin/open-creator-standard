/**
 * Shared helpers for the integration tests: where the package's files live, loading JSON files as `unknown`, Ajv
 * set-up and readable failure messages. Every integration spec imports these instead of keeping its own copy.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
// Under NodeNext a default import of these CommonJS modules is typed as the whole module, so the class comes from
// Ajv's named export and the plugin from the module's `default` property; both exist at runtime as well.
import { Ajv2020, type ErrorObject, type ValidateFunction } from 'ajv/dist/2020.js';
import ajvFormatsModule from 'ajv-formats';
import { expect } from 'vitest';

/** Absolute path of the package root, with a trailing separator. */
export const PACKAGE_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

export const EXAMPLES_DIRECTORY = join(PACKAGE_ROOT, 'examples', '0.2');
export const SCHEMA_DIRECTORY = join(PACKAGE_ROOT, 'schema', '0.2');
export const STRUCTURAL_FIXTURES_DIRECTORY = join(PACKAGE_ROOT, 'test', 'integration', 'fixtures', 'structural');
export const CODE_ONLY_FIXTURES_DIRECTORY = join(PACKAGE_ROOT, 'test', 'integration', 'fixtures', 'code-only');
export const SPEC_DOCUMENT_PATH = join(PACKAGE_ROOT, 'SPEC.md');

/** The file holding the schema that accepts any record type. */
export const ANY_RECORD_SCHEMA_FILE = 'record.schema.json';

/** One JSON file, parsed but not yet validated. */
export interface LoadedJsonFile {
  readonly fileName: string;
  readonly content: unknown;
}

/** Names of the `.json` files in a directory, sorted so test order is stable. */
export function listJsonFileNames(directory: string): string[] {
  return readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .sort();
}

/** Reads and parses one JSON file. The result is `unknown` until a validator has looked at it. */
export function readJsonFile(path: string): unknown {
  const content: unknown = JSON.parse(readFileSync(path, 'utf8'));
  return content;
}

/** Every `.json` file of a directory, parsed, in name order. */
export function loadJsonFiles(directory: string): LoadedJsonFile[] {
  return listJsonFileNames(directory).map((fileName) => ({ fileName, content: readJsonFile(join(directory, fileName)) }));
}

/** An Ajv instance for draft 2020-12 in strict mode, reporting every error, with the standard formats. */
export function createAjv(): Ajv2020 {
  const ajv = new Ajv2020({ strict: true, allErrors: true });
  ajvFormatsModule.default(ajv);
  return ajv;
}

/** True for a parsed JSON object (not an array or null). */
export function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Compiles one committed schema file in its own Ajv instance: the files are self-contained and reuse the same
 * `$defs` names, so they are never registered side by side. Throws when Ajv strict mode rejects the schema.
 */
export function compileSchemaFile(fileName: string): ValidateFunction {
  const schema = readJsonFile(join(SCHEMA_DIRECTORY, fileName));
  if (!isJsonObject(schema)) {
    throw new Error(`${fileName} does not contain a JSON object.`);
  }
  return createAjv().compile(schema);
}

const compiledValidators = new Map<string, ValidateFunction>();

/** The compiled validator of a committed schema file, compiled once per test file run. */
export function schemaValidator(fileName: string): ValidateFunction {
  const cached = compiledValidators.get(fileName);
  if (cached !== undefined) {
    return cached;
  }
  const compiled = compileSchemaFile(fileName);
  compiledValidators.set(fileName, compiled);
  return compiled;
}

/** Ajv's verdict on one document, with its errors already formatted for an assertion message. */
export interface SchemaVerdict {
  readonly valid: boolean;
  readonly errorText: string;
}

/** Validates a document against one committed schema file. */
export function checkAgainstSchemaFile(fileName: string, document: unknown): SchemaVerdict {
  const validate = schemaValidator(fileName);
  const valid = validate(document);
  return { valid, errorText: describeAjvErrors(validate.errors) };
}

/** The schema file for one record type, e.g. `physicalObject.schema.json`. */
export function schemaFileForRecordType(recordType: string): string {
  return `${recordType}.schema.json`;
}

/** The `recordType` a raw document declares, read without validating the rest of it. */
export function declaredRecordType(document: unknown): string {
  if (isJsonObject(document) && typeof document.recordType === 'string') {
    return document.recordType;
  }
  throw new Error('The document does not declare a string recordType.');
}

/** Ajv errors as one line each, for assertion messages. */
export function describeAjvErrors(errors: readonly ErrorObject[] | null | undefined): string {
  if (errors === null || errors === undefined || errors.length === 0) {
    return '(no Ajv errors)';
  }
  return errors.map((error) => `${error.instancePath === '' ? '/' : error.instancePath} ${error.message ?? error.keyword}`).join('\n');
}

interface DescribableIssue {
  readonly path: readonly (string | number)[];
  readonly code: string;
  readonly message: string;
}

/** Validation issues as one line each, for assertion messages. */
export function describeIssues(issues: readonly DescribableIssue[]): string {
  if (issues.length === 0) {
    return '(no issues)';
  }
  return issues.map((issue) => `${JSON.stringify(issue.path)} ${issue.code}: ${issue.message}`).join('\n');
}

/** The result shape shared by `parseRecord` and the other parsers of the package. */
export type ParseOutcome<Value> =
  | { readonly ok: true; readonly value: Value }
  | { readonly ok: false; readonly issues: readonly DescribableIssue[] };

/** Asserts that parsing succeeded and returns the value; the failure message lists every issue. */
export function expectParsed<Value>(label: string, outcome: ParseOutcome<Value>): Value {
  if (!outcome.ok) {
    expect.fail(`${label} was rejected:\n${describeIssues(outcome.issues)}`);
  }
  return outcome.value;
}

/** Asserts that parsing failed and returns the issues. */
export function expectRejected(label: string, outcome: ParseOutcome<unknown>): readonly DescribableIssue[] {
  if (outcome.ok) {
    expect.fail(`${label} was accepted, but it should have been rejected.`);
  }
  return outcome.issues;
}

/** The result shape of `toPublicRecord`. */
export type ProjectionOutcome<Value> =
  | { readonly kind: 'public'; readonly record: Value }
  | { readonly kind: 'notPublic' }
  | { readonly kind: 'invalid'; readonly issues: readonly DescribableIssue[] };

/** Asserts that a projection produced a public record and returns it. */
export function expectPublic<Value>(label: string, projection: ProjectionOutcome<Value>): Value {
  if (projection.kind === 'invalid') {
    expect.fail(`${label}: toPublicRecord found the input invalid:\n${describeIssues(projection.issues)}`);
  }
  if (projection.kind === 'notPublic') {
    expect.fail(`${label}: toPublicRecord returned notPublic.`);
  }
  return projection.record;
}
