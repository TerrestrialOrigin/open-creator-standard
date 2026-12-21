import { describe, expect, it } from 'vitest';
import { RECORD_DESCRIPTIONS } from '../records/recordSchemas.js';
import { RECORD_TYPES } from '../vocabularies.js';
import { buildJsonSchemas, type JsonSchemaFile, serializeJsonSchema } from './buildJsonSchemas.js';

const DRAFT_2020_12 = 'https://json-schema.org/draft/2020-12/schema';

function schemaFile(fileName: string): JsonSchemaFile {
  const file = buildJsonSchemas().find((candidate) => candidate.fileName === fileName);
  if (file === undefined) {
    expect.fail(`No generated schema file named ${fileName}.`);
  }
  return file;
}

describe('buildJsonSchemas: files', () => {
  it('generates seven files: one per record type and record.schema.json', () => {
    const fileNames = buildJsonSchemas().map((file) => file.fileName);
    expect(fileNames).toEqual([...RECORD_TYPES.map((recordType) => `${recordType}.schema.json`), 'record.schema.json']);
  });

  it.each(buildJsonSchemas())('$fileName declares draft 2020-12', ({ schema }) => {
    expect(schema.$schema).toBe(DRAFT_2020_12);
  });

  it.each(buildJsonSchemas())('$fileName has a non-empty title and description', ({ schema }) => {
    expect(schema.title).toEqual(expect.stringMatching(/\S/));
    expect(schema.description).toEqual(expect.stringMatching(/\S/));
  });

  it.each(buildJsonSchemas())('$fileName starts with $schema, $id, title and description', ({ schema }) => {
    expect(Object.keys(schema).slice(0, 4)).toEqual(['$schema', '$id', 'title', 'description']);
  });
});

describe('buildJsonSchemas: record type files', () => {
  it.each(RECORD_TYPES)('%s.schema.json has the id urn:open-creator-standard:0.2:%s', (recordType) => {
    expect(schemaFile(`${recordType}.schema.json`).schema.$id).toBe(`urn:open-creator-standard:0.2:${recordType}`);
  });

  it.each(RECORD_TYPES)('%s.schema.json takes its title and description from RECORD_DESCRIPTIONS', (recordType) => {
    const { title, description } = RECORD_DESCRIPTIONS[recordType];
    expect(schemaFile(`${recordType}.schema.json`).schema).toMatchObject({ title: `Open Creator Standard 0.2: ${title}`, description });
  });

  it.each(RECORD_TYPES)('%s.schema.json describes an object whose recordType is %s', (recordType) => {
    expect(schemaFile(`${recordType}.schema.json`).schema).toMatchObject({
      type: 'object',
      properties: { recordType: { const: recordType } },
    });
  });
});

describe('buildJsonSchemas: record.schema.json', () => {
  it('has the id urn:open-creator-standard:0.2:record', () => {
    expect(schemaFile('record.schema.json').schema.$id).toBe('urn:open-creator-standard:0.2:record');
  });

  it('is titled and described as any record', () => {
    expect(schemaFile('record.schema.json').schema).toMatchObject({
      title: 'Open Creator Standard 0.2: any record',
      description: 'Any record of the Open Creator Standard 0.2, selected by recordType.',
    });
  });

  it('offers one alternative per record type', () => {
    const { oneOf } = schemaFile('record.schema.json').schema;
    expect(oneOf).toHaveLength(RECORD_TYPES.length);
    expect(oneOf).toMatchObject(RECORD_TYPES.map((recordType) => ({ type: 'object', properties: { recordType: { const: recordType } } })));
  });
});

describe('serializeJsonSchema', () => {
  it.each(buildJsonSchemas())('writes $fileName as two-space JSON with one trailing newline', (file) => {
    const text = serializeJsonSchema(file);
    expect(text).toBe(`${JSON.stringify(file.schema, null, 2)}\n`);
    expect(text.endsWith('}\n')).toBe(true);
    expect(text.split('\n')[1]).toBe(`  "$schema": "${DRAFT_2020_12}",`);
  });

  it('round-trips through JSON.parse', () => {
    const file = schemaFile('creator.schema.json');
    expect(JSON.parse(serializeJsonSchema(file))).toEqual(file.schema);
  });
});

describe('buildJsonSchemas: determinism', () => {
  it('generates identical text on two runs', () => {
    const firstRun = buildJsonSchemas().map(serializeJsonSchema);
    const secondRun = buildJsonSchemas().map(serializeJsonSchema);
    expect(secondRun).toEqual(firstRun);
  });
});
