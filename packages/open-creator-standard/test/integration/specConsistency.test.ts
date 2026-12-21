/**
 * SPEC.md's field tables (§2 envelope, §7.1–§7.6 record types) against the BUILT package's disclosure tables and the
 * committed JSON Schema files: each record type's fields are exactly the keys of its disclosure table, each field has
 * the same disclosure class in both, and the fields marked required are the ones the schema file requires.
 * Run `npm run build` first. No mocks: the real SPEC.md, the real schema files and the built package.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type Disclosure, DISCLOSURE_TABLES, OPT_IN_CATEGORIES, RECORD_TYPES, type RecordType } from '@terrestrialorigin/open-creator-standard';
import { isJsonObject, readJsonFile, SCHEMA_DIRECTORY, schemaFileForRecordType, SPEC_DOCUMENT_PATH } from './support/conformanceSupport.js';

/** One field as a SPEC.md field table describes it. */
interface SpecField {
  readonly name: string;
  readonly required: boolean;
  readonly disclosure: Disclosure;
}

const FIELD_TABLE_HEADER = '| Field | Type | Required | Public |';
const TABLE_SEPARATOR = /^\|(?:\s*-+\s*\|)+$/;
const ENVELOPE_HEADING = /^## 2\. Common envelope$/;
const RECORD_TYPE_HEADING = /^### 7\.\d+ `([A-Za-z]+)`$/;
const ANY_HEADING = /^#{1,6} /;
/** Table cells are separated by `|`; a `\|` inside a cell (e.g. `canonical \| mirror`) is part of the cell. */
const UNESCAPED_PIPE = /(?<!\\)\|/;
const FIELD_NAMES_CELL = /^`[A-Za-z]+`(?:, `[A-Za-z]+`)*$/;
const REQUIRED_YES_CELL = /^yes(?: \(.+\))?$/;
const OPT_IN_CELL = /^opt-in `([A-Za-z]+)`$/;

/** The Public column's fixed wordings and the disclosure class each one stands for. */
const FIXED_DISCLOSURES: ReadonlyMap<string, Disclosure> = new Map<string, Disclosure>([
  ['public', 'public'],
  ['public (images)', 'publicImages'],
  ['public (business sellers)', 'public'],
  ['**never**', 'private'],
]);

const specLines = readFileSync(SPEC_DOCUMENT_PATH, 'utf8').split('\n');

/** The lines under the heading `heading` matches, up to the next heading of any level. Fails when it is missing. */
function sectionLines(heading: RegExp, label: string): string[] {
  const start = specLines.findIndex((line) => heading.test(line));
  if (start === -1) {
    throw new Error(`SPEC.md has no ${label} section (no heading matches ${heading.source}).`);
  }
  const rest = specLines.slice(start + 1);
  const end = rest.findIndex((line) => ANY_HEADING.test(line));
  return end === -1 ? rest : rest.slice(0, end);
}

function isTableLine(line: string): boolean {
  return line.trim().startsWith('|');
}

/** The trimmed cells of one table line, without the empty strings outside the first and last `|`. */
function tableCells(line: string): string[] {
  return line
    .trim()
    .split(UNESCAPED_PIPE)
    .slice(1, -1)
    .map((cell) => cell.trim());
}

/** The body rows of a section's `| Field | Type | Required | Public |` table. Fails when it is missing or empty. */
function fieldTableRows(lines: readonly string[], label: string): string[][] {
  const headerIndex = lines.findIndex((line) => line.trim() === FIELD_TABLE_HEADER);
  if (headerIndex === -1) {
    throw new Error(`SPEC.md ${label} has no table headed ${FIELD_TABLE_HEADER}`);
  }
  if (!TABLE_SEPARATOR.test(lines[headerIndex + 1]?.trim() ?? '')) {
    throw new Error(`SPEC.md ${label}: the field table header is not followed by a |---| separator row.`);
  }
  const body = lines.slice(headerIndex + 2);
  const end = body.findIndex((line) => !isTableLine(line));
  const rows = (end === -1 ? body : body.slice(0, end)).map(tableCells);
  if (rows.length === 0) {
    throw new Error(`SPEC.md ${label}: the field table has no rows.`);
  }
  return rows;
}

/** The names in a Field cell: one or more backticked names separated by commas, e.g. `` `birthDate`, `deathDate` ``. */
function parseFieldNames(cell: string, label: string): string[] {
  if (!FIELD_NAMES_CELL.test(cell)) {
    throw new Error(`SPEC.md ${label}: the Field cell "${cell}" is not backticked names separated by commas.`);
  }
  return cell.split(',').map((name) => name.trim().slice(1, -1));
}

/** True for **yes** (with an optional note such as "(≥ 1)"), false for no. */
function parseRequired(cell: string, label: string): boolean {
  const plain = cell.replaceAll('**', '');
  if (REQUIRED_YES_CELL.test(plain)) {
    return true;
  }
  if (plain === 'no') {
    return false;
  }
  throw new Error(`SPEC.md ${label}: the Required cell "${cell}" is neither yes nor no.`);
}

/** The disclosure class a Public cell names. Fails for a wording or opt-in category the package does not define. */
function parseDisclosure(cell: string, label: string): Disclosure {
  const fixed = FIXED_DISCLOSURES.get(cell);
  if (fixed !== undefined) {
    return fixed;
  }
  const optInName = OPT_IN_CELL.exec(cell)?.[1];
  const category = OPT_IN_CATEGORIES.find((candidate) => candidate === optInName);
  if (category === undefined) {
    throw new Error(`SPEC.md ${label}: the Public cell "${cell}" is not a known disclosure class.`);
  }
  return category;
}

/** The fields one table row describes; a row may name several fields that share a type, requirement and class. */
function fieldsOfRow(cells: readonly string[], label: string): SpecField[] {
  const [namesCell, typeCell, requiredCell, publicCell] = cells;
  if (cells.length !== 4 || namesCell === undefined || typeCell === undefined || requiredCell === undefined || publicCell === undefined) {
    throw new Error(`SPEC.md ${label}: a field table row has ${cells.length} cells instead of 4: | ${cells.join(' | ')} |`);
  }
  const required = parseRequired(requiredCell, label);
  const disclosure = parseDisclosure(publicCell, label);
  return parseFieldNames(namesCell, label).map((name) => ({ name, required, disclosure }));
}

function sectionFields(heading: RegExp, label: string): SpecField[] {
  return fieldTableRows(sectionLines(heading, label), label).flatMap((cells) => fieldsOfRow(cells, label));
}

function recordTypeHeading(recordType: RecordType): RegExp {
  return new RegExp(`^### 7\\.\\d+ \`${recordType}\`$`);
}

/** Every field of a record type per SPEC.md: the §2 envelope fields followed by the record type's §7 fields. */
function specFieldsOf(recordType: RecordType): SpecField[] {
  const envelope = sectionFields(ENVELOPE_HEADING, '§2 (common envelope)');
  return [...envelope, ...sectionFields(recordTypeHeading(recordType), `§7 \`${recordType}\``)];
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

/** The `required` list of a record type's committed JSON Schema file. */
function schemaRequiredFields(recordType: RecordType): string[] {
  const fileName = schemaFileForRecordType(recordType);
  const schema = readJsonFile(join(SCHEMA_DIRECTORY, fileName));
  const required = isJsonObject(schema) ? schema.required : undefined;
  if (!isStringArray(required)) {
    throw new Error(`${fileName} has no "required" list of strings.`);
  }
  return required;
}

function namesOf(fields: readonly SpecField[]): string[] {
  return fields.map((field) => field.name).sort();
}

describe('SPEC.md field tables', () => {
  it('§7 has one section for each record type, and no others', () => {
    const sectionTypes = specLines.flatMap((line) => RECORD_TYPE_HEADING.exec(line)?.[1] ?? []);
    expect(sectionTypes.sort()).toEqual([...RECORD_TYPES].sort());
  });

  it.each(RECORD_TYPES)('%s: the fields listed in §2 and §7 are exactly the keys of DISCLOSURE_TABLES', (recordType) => {
    const tableFields = Object.keys(DISCLOSURE_TABLES[recordType]).sort();
    expect(namesOf(specFieldsOf(recordType)), 'SPEC.md fields (received) differ from the disclosure table keys (expected)').toEqual(tableFields);
  });

  it.each(RECORD_TYPES)('%s: each field has the same disclosure class in SPEC.md and DISCLOSURE_TABLES', (recordType) => {
    const specClasses = Object.fromEntries(specFieldsOf(recordType).map((field) => [field.name, field.disclosure]));
    expect(specClasses, 'SPEC.md Public column (received) differs from DISCLOSURE_TABLES (expected)').toEqual({ ...DISCLOSURE_TABLES[recordType] });
  });

  it.each(RECORD_TYPES)('%s: the fields marked required are the ones its JSON Schema file requires', (recordType) => {
    const specRequired = namesOf(specFieldsOf(recordType).filter((field) => field.required));
    expect(specRequired, `SPEC.md required fields (received) differ from the required list of ${schemaFileForRecordType(recordType)} (expected)`).toEqual(
      schemaRequiredFields(recordType).sort(),
    );
  });
});
