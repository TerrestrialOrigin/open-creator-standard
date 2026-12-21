import { z } from 'zod';
import { RECORD_DESCRIPTIONS, RECORD_SCHEMAS } from '../records/recordSchemas.js';
import { SUPPORTED_SPEC_SERIES } from '../version.js';
import { RECORD_TYPES, type RecordType } from '../vocabularies.js';

/** One generated JSON Schema document and the file name it is published under. */
export interface JsonSchemaFile {
  readonly fileName: string;
  readonly schema: Readonly<Record<string, unknown>>;
}

const SCHEMA_ID_PREFIX = `urn:open-creator-standard:${SUPPORTED_SPEC_SERIES}:`;

function toJsonSchema(schema: z.ZodType): Record<string, unknown> {
  return z.toJSONSchema(schema, { target: 'draft-2020-12', unrepresentable: 'throw', io: 'input' });
}

/** Puts the identifying keywords first so the files read well, then the generated body. */
function withHeader(name: string, title: string, description: string, body: Record<string, unknown>): Record<string, unknown> {
  const { $schema: draft, ...rest } = body;
  return { $schema: draft, $id: `${SCHEMA_ID_PREFIX}${name}`, title, description, ...rest };
}

function recordTypeFile(recordType: RecordType): JsonSchemaFile {
  const { title, description } = RECORD_DESCRIPTIONS[recordType];
  const body = toJsonSchema(RECORD_SCHEMAS[recordType]);
  return { fileName: `${recordType}.schema.json`, schema: withHeader(recordType, `Open Creator Standard ${SUPPORTED_SPEC_SERIES}: ${title}`, description, body) };
}

function anyRecordFile(): JsonSchemaFile {
  const anyRecord = z.discriminatedUnion('recordType', [
    RECORD_SCHEMAS.creator,
    RECORD_SCHEMAS.registry,
    RECORD_SCHEMAS.creativeWork,
    RECORD_SCHEMAS.physicalObject,
    RECORD_SCHEMAS.listing,
    RECORD_SCHEMAS.transfer,
  ]);
  const description = `Any record of the Open Creator Standard ${SUPPORTED_SPEC_SERIES}, selected by recordType.`;
  return { fileName: 'record.schema.json', schema: withHeader('record', `Open Creator Standard ${SUPPORTED_SPEC_SERIES}: any record`, description, toJsonSchema(anyRecord)) };
}

/**
 * Generates the draft 2020-12 JSON Schema documents of the standard from the reference schemas: one per record type
 * and `record.schema.json` for any record. Rules JSON Schema cannot express are listed in SPEC.md as code-only.
 */
export function buildJsonSchemas(): JsonSchemaFile[] {
  return [...RECORD_TYPES.map(recordTypeFile), anyRecordFile()];
}

/** The exact text a schema file is committed with: two-space JSON and a final newline. */
export function serializeJsonSchema(file: JsonSchemaFile): string {
  return `${JSON.stringify(file.schema, null, 2)}\n`;
}
