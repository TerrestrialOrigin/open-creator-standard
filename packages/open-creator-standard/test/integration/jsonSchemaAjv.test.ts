/**
 * The generated JSON Schema files, checked by an independent validator (Ajv), and their parity with the reference
 * validator: examples pass both, structural fixtures fail both, code-only fixtures fail only the reference validator
 * and are listed in SPEC.md. No mocks: real Ajv, real schema files, real source.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type IssueCode, type IssuePathElement, parseRecord, RECORD_TYPES } from '../../src/index.js';
import {
  ANY_RECORD_SCHEMA_FILE,
  checkAgainstSchemaFile,
  CODE_ONLY_FIXTURES_DIRECTORY,
  compileSchemaFile,
  declaredRecordType,
  describeIssues,
  EXAMPLES_DIRECTORY,
  expectParsed,
  expectRejected,
  isJsonObject,
  listJsonFileNames,
  loadJsonFiles,
  type LoadedJsonFile,
  readJsonFile,
  SCHEMA_DIRECTORY,
  schemaFileForRecordType,
  SPEC_DOCUMENT_PATH,
  STRUCTURAL_FIXTURES_DIRECTORY,
} from './support/conformanceSupport.js';

interface ExpectedIssue {
  readonly path: readonly IssuePathElement[];
  readonly code: IssueCode;
}

/** The one issue `parseRecord` must report for each structural fixture: proof that only the intended rule fires. */
const STRUCTURAL_EXPECTATIONS: Readonly<Record<string, ExpectedIssue>> = {
  'bad-enum.json': { path: ['workType'], code: 'invalidValue' },
  'control-character.json': { path: ['title'], code: 'invalidFormat' },
  'duplicate-list-entry.json': { path: ['keywords', 3], code: 'duplicate' },
  'empty-creators.json': { path: ['creators'], code: 'tooShort' },
  'formatted-price.json': { path: ['price', 'amount'], code: 'invalidFormat' },
  'http-url.json': { path: ['purchaseLinks', 0, 'url'], code: 'invalidFormat' },
  'image-path-traversal.json': { path: ['images', 0, 'uri'], code: 'invalidFormat' },
  'measurement-set-without-values.json': { path: ['dimensions', 'sets', 0], code: 'required' },
  'missing-required.json': { path: ['status'], code: 'required' },
  'party-without-name-or-ref.json': { path: ['seller'], code: 'required' },
  'too-long-title.json': { path: ['title'], code: 'tooLong' },
  'too-many-extension-namespaces.json': { path: ['extensions'], code: 'tooMany' },
  'unknown-field.json': { path: ['commissionPercent'], code: 'unknownField' },
  'unknown-nested-field.json': { path: ['dimensions', 'sets', 0, 'color'], code: 'unknownField' },
  'unsupported-spec-version.json': { path: ['specVersion'], code: 'unsupportedSpecVersion' },
  'uppercase-uuid.json': { path: ['id'], code: 'invalidFormat' },
  'zero-height.json': { path: ['dimensions', 'sets', 0, 'height'], code: 'outOfRange' },
};

const TOO_DEEP_EXTENSION_PATH = ['history', ...Array.from({ length: 10 }, (_unused, index) => `level${index + 1}`)];

/**
 * The value walk counts the array itself as the first value, so the 10,001st value, the first one over the limit, is
 * the array element at index 9,999.
 */
const FIRST_ELEMENT_OVER_VALUE_LIMIT = 9_999;

/** The one issue `parseRecord` must report for each code-only fixture. */
const CODE_ONLY_EXPECTATIONS: Readonly<Record<string, ExpectedIssue>> = {
  'death-before-birth.json': { path: ['deathDate'], code: 'inconsistent' },
  'duplicate-extent.json': { path: ['dimensions', 'sets', 1, 'extent'], code: 'duplicate' },
  'duplicate-identifier.json': { path: ['identifiers', 1], code: 'duplicate' },
  'duplicate-image-id.json': { path: ['images', 1, 'id'], code: 'duplicate' },
  'duplicate-location-url.json': { path: ['locations', 1, 'url'], code: 'duplicate' },
  'duplicate-purchase-link.json': { path: ['purchaseLinks', 1, 'url'], code: 'duplicate' },
  'edition-number-above-size.json': { path: ['edition', 'copyNumber'], code: 'inconsistent' },
  'extension-proto-key.json': { path: ['extensions', 'org.example.gallery', '__proto__'], code: 'invalidValue' },
  'extension-too-deep.json': { path: ['extensions', 'org.example.gallery', ...TOO_DEEP_EXTENSION_PATH], code: 'tooLarge' },
  'extension-too-large.json': { path: ['extensions', 'org.example.archive'], code: 'tooLarge' },
  'extension-too-many-values.json': { path: ['extensions', 'org.example.climate', FIRST_ELEMENT_OVER_VALUE_LIMIT], code: 'tooLarge' },
  'gtin-bad-check-digit.json': { path: ['identifiers', 1, 'value'], code: 'invalidFormat' },
  'gtin-wrong-length.json': { path: ['identifiers', 1, 'value'], code: 'invalidFormat' },
  'impossible-date.json': { path: ['creation', 'date'], code: 'invalidFormat' },
  'numbered-unique-edition.json': { path: ['edition', 'copyNumber'], code: 'inconsistent' },
  'other-identifier-without-label.json': { path: ['identifiers', 0, 'label'], code: 'required' },
  'reversed-interval.json': { path: ['creation', 'date'], code: 'inconsistent' },
  'two-canonical-locations.json': { path: ['locations', 1, 'role'], code: 'duplicate' },
  'two-primary-images.json': { path: ['images', 1, 'isPrimary'], code: 'duplicate' },
  'updated-before-created.json': { path: ['updatedAt'], code: 'inconsistent' },
  'uri-identifier-bad-scheme.json': { path: ['identifiers', 1, 'value'], code: 'invalidFormat' },
};

const CODE_ONLY_TABLE_START = '<!-- code-only-rules:start -->';
const CODE_ONLY_TABLE_END = '<!-- code-only-rules:end -->';
const FIXTURE_CELL_PATTERN = /^`([^`]+\.json)`$/;

const schemaFileNames = listJsonFileNames(SCHEMA_DIRECTORY);
const examples = loadJsonFiles(EXAMPLES_DIRECTORY);
const structuralFixtures = loadJsonFiles(STRUCTURAL_FIXTURES_DIRECTORY);
const codeOnlyFixtures = loadJsonFiles(CODE_ONLY_FIXTURES_DIRECTORY);

/** The table rows between the code-only markers in SPEC.md, header and separator rows excluded. */
function codeOnlyTableRows(specText: string): string[] {
  const start = specText.indexOf(CODE_ONLY_TABLE_START);
  const end = specText.indexOf(CODE_ONLY_TABLE_END);
  if (start === -1 || end === -1 || end < start) {
    throw new Error(`SPEC.md has no table between ${CODE_ONLY_TABLE_START} and ${CODE_ONLY_TABLE_END}.`);
  }
  const rows = specText
    .slice(start + CODE_ONLY_TABLE_START.length, end)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('|'));
  return rows.slice(2);
}

/** The fixture file named in the last column of one table row, e.g. `| rule | \`impossible-date.json\` |`. */
function fixtureNameOfRow(row: string): string {
  const cells = row.split('|').map((cell) => cell.trim());
  const lastCell = cells.filter((cell) => cell !== '').at(-1) ?? '';
  const match = FIXTURE_CELL_PATTERN.exec(lastCell);
  if (match?.[1] === undefined) {
    throw new Error(`This SPEC.md code-only row does not end with a fixture name in backticks: ${row}`);
  }
  return match[1];
}

function codeOnlyFixturesListedInSpec(): string[] {
  return codeOnlyTableRows(readFileSync(SPEC_DOCUMENT_PATH, 'utf8')).map(fixtureNameOfRow);
}

function expectationFor(expectations: Readonly<Record<string, ExpectedIssue>>, fileName: string): ExpectedIssue {
  const expected = expectations[fileName];
  if (expected === undefined) {
    throw new Error(`No expected issue is declared for ${fileName}.`);
  }
  return expected;
}

/** Asserts that parseRecord rejects the fixture with exactly the one expected issue. */
function expectOnlyExpectedIssue(fixture: LoadedJsonFile, expected: ExpectedIssue): void {
  const issues = expectRejected(fixture.fileName, parseRecord(fixture.content));
  expect(issues, `parseRecord issues for ${fixture.fileName}:\n${describeIssues(issues)}`).toEqual([
    expect.objectContaining({ path: expected.path, code: expected.code }),
  ]);
}

/** Ajv's verdicts on a document against record.schema.json and against its own record type's file. */
function bothSchemaVerdicts(document: unknown) {
  return [ANY_RECORD_SCHEMA_FILE, schemaFileForRecordType(declaredRecordType(document))].map((fileName) => ({
    fileName,
    ...checkAgainstSchemaFile(fileName, document),
  }));
}

function parseIssueText(document: unknown): string {
  const result = parseRecord(document);
  return result.ok ? '(parseRecord accepted it)' : describeIssues(result.issues);
}

describe('generated JSON Schema files', () => {
  it('are one file per record type plus record.schema.json', () => {
    const expected = [...RECORD_TYPES.map(schemaFileForRecordType), ANY_RECORD_SCHEMA_FILE].sort();
    expect(schemaFileNames).toEqual(expected);
  });

  it.each(schemaFileNames)('%s compiles in Ajv strict mode', (fileName) => {
    expect(() => compileSchemaFile(fileName)).not.toThrow();
  });

  it.each(schemaFileNames)('%s declares $schema, a urn $id, a title and a description', (fileName) => {
    const name = fileName.replace(/\.schema\.json$/, '');
    const schema = readJsonFile(join(SCHEMA_DIRECTORY, fileName));
    if (!isJsonObject(schema)) {
      expect.fail(`${fileName} does not contain a JSON object.`);
    }
    expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
    expect(schema.$id).toBe(`urn:open-creator-standard:0.2:${name}`);
    expect(typeof schema.title).toBe('string');
    expect(typeof schema.description).toBe('string');
  });
});

describe('examples in examples/0.2', () => {
  it('include at least one record of every record type', () => {
    const declaredTypes = new Set(examples.map((example) => declaredRecordType(example.content)));
    expect([...declaredTypes].sort()).toEqual([...RECORD_TYPES].sort());
  });

  it.each(examples)('$fileName is accepted by parseRecord', (example) => {
    expectParsed(example.fileName, parseRecord(example.content));
  });

  it.each(examples)('$fileName is valid against record.schema.json and its record type file', (example) => {
    for (const verdict of bothSchemaVerdicts(example.content)) {
      expect(verdict.valid, `Ajv (${verdict.fileName}) rejected ${example.fileName}:\n${verdict.errorText}`).toBe(true);
    }
  });
});

describe('structural fixtures: rules the JSON Schema expresses', () => {
  it('each fixture file has a declared expected issue, and each declared issue has a file', () => {
    expect(structuralFixtures.map((fixture) => fixture.fileName)).toEqual(Object.keys(STRUCTURAL_EXPECTATIONS).sort());
  });

  it.each(structuralFixtures)('$fileName is rejected by Ajv against both schema files', (fixture) => {
    for (const verdict of bothSchemaVerdicts(fixture.content)) {
      const message = `Ajv (${verdict.fileName}) accepted ${fixture.fileName}; parseRecord said:\n${parseIssueText(fixture.content)}`;
      expect(verdict.valid, message).toBe(false);
    }
  });

  it.each(structuralFixtures)('$fileName is rejected by parseRecord with exactly the expected issue', (fixture) => {
    expectOnlyExpectedIssue(fixture, expectationFor(STRUCTURAL_EXPECTATIONS, fixture.fileName));
  });
});

describe('code-only fixtures: rules JSON Schema cannot express', () => {
  it('each fixture file has a declared expected issue, and each declared issue has a file', () => {
    expect(codeOnlyFixtures.map((fixture) => fixture.fileName)).toEqual(Object.keys(CODE_ONLY_EXPECTATIONS).sort());
  });

  it('SPEC.md lists each code-only fixture once', () => {
    const listed = codeOnlyFixturesListedInSpec();
    expect(listed.length, `SPEC.md lists a fixture more than once: ${listed.join(', ')}`).toBe(new Set(listed).size);
  });

  it('every fixture listed in SPEC.md exists in fixtures/code-only', () => {
    const existing = codeOnlyFixtures.map((fixture) => fixture.fileName);
    const missing = codeOnlyFixturesListedInSpec().filter((fileName) => !existing.includes(fileName));
    expect(missing, 'SPEC.md lists fixtures that do not exist').toEqual([]);
  });

  it('every file in fixtures/code-only is listed in SPEC.md', () => {
    const listed = codeOnlyFixturesListedInSpec();
    const unlisted = codeOnlyFixtures.map((fixture) => fixture.fileName).filter((fileName) => !listed.includes(fileName));
    expect(unlisted, 'code-only fixtures missing from the SPEC.md table').toEqual([]);
  });

  it.each(codeOnlyFixtures)('$fileName is accepted by Ajv against both schema files', (fixture) => {
    for (const verdict of bothSchemaVerdicts(fixture.content)) {
      expect(verdict.valid, `Ajv (${verdict.fileName}) rejected ${fixture.fileName}:\n${verdict.errorText}`).toBe(true);
    }
  });

  it.each(codeOnlyFixtures)('$fileName is rejected by parseRecord with exactly the expected issue', (fixture) => {
    expectOnlyExpectedIssue(fixture, expectationFor(CODE_ONLY_EXPECTATIONS, fixture.fileName));
  });
});
