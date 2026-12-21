import type { z } from 'zod';
import { findForbiddenKey } from '../common/forbiddenKeys.js';
import { creativeWorkSchema } from '../records/creativeWork.js';
import { creatorSchema } from '../records/creator.js';
import { listingSchema } from '../records/listing.js';
import { physicalObjectSchema } from '../records/physicalObject.js';
import type { OcsRecord, RecordByType } from '../records/recordSchemas.js';
import { registrySchema } from '../records/registry.js';
import { transferSchema } from '../records/transfer.js';
import { SPEC_VERSION_PATTERN, SUPPORTED_SPEC_SERIES } from '../version.js';
import { RECORD_TYPES, type RecordType, RESERVED_RECORD_TYPES } from '../vocabularies.js';
import type { ValidationIssue, ValidationResult } from './issueCodes.js';
import { mapZodIssues } from './mapZodIssues.js';

type RecordParsers = { readonly [Type in RecordType]: (input: unknown) => ValidationResult<RecordByType[Type]> };

function failure(issue: ValidationIssue): { readonly ok: false; readonly issues: readonly ValidationIssue[] } {
  return { ok: false, issues: [issue] };
}

function runSchema<Schema extends z.ZodType>(schema: Schema, input: unknown): ValidationResult<z.output<Schema>> {
  const forbiddenKeyPath = findForbiddenKey(input);
  if (forbiddenKeyPath !== null) {
    return failure({ path: forbiddenKeyPath, code: 'invalidValue', message: 'Keys named __proto__, constructor or prototype are not allowed.' });
  }
  const result = schema.safeParse(input);
  return result.success ? { ok: true, value: result.data } : { ok: false, issues: mapZodIssues(result.error.issues, input) };
}

type JsonObject = Readonly<Record<string, unknown>>;

type HeaderCheck = { readonly ok: true; readonly object: JsonObject } | { readonly ok: false; readonly issue: ValidationIssue };

function isJsonObject(input: unknown): input is JsonObject {
  return typeof input === 'object' && input !== null && !Array.isArray(input);
}

/** Rejects non-objects and records of another version before any field is examined. */
function checkHeader(input: unknown): HeaderCheck {
  if (!isJsonObject(input)) {
    return { ok: false, issue: { path: [], code: 'invalidType', message: 'A record must be a JSON object.' } };
  }
  const declaredVersion = input.specVersion;
  if (typeof declaredVersion === 'string' && !SPEC_VERSION_PATTERN.test(declaredVersion)) {
    const message = `This record declares a version other than ${SUPPORTED_SPEC_SERIES}.x; this validator reads ${SUPPORTED_SPEC_SERIES}.x records only.`;
    return { ok: false, issue: { path: ['specVersion'], code: 'unsupportedSpecVersion', message } };
  }
  return { ok: true, object: input };
}

function parseWithHeader<Output>(schema: z.ZodType<Output>, input: unknown): ValidationResult<Output> {
  const header = checkHeader(input);
  return header.ok ? runSchema(schema, input) : failure(header.issue);
}

/** Validates input as a creator record. */
export function parseCreator(input: unknown): ValidationResult<RecordByType['creator']> {
  return parseWithHeader(creatorSchema, input);
}

/** Validates input as a registry record. */
export function parseRegistry(input: unknown): ValidationResult<RecordByType['registry']> {
  return parseWithHeader(registrySchema, input);
}

/** Validates input as a creative work record. */
export function parseCreativeWork(input: unknown): ValidationResult<RecordByType['creativeWork']> {
  return parseWithHeader(creativeWorkSchema, input);
}

/** Validates input as a physical object record. */
export function parsePhysicalObject(input: unknown): ValidationResult<RecordByType['physicalObject']> {
  return parseWithHeader(physicalObjectSchema, input);
}

/** Validates input as a listing record. */
export function parseListing(input: unknown): ValidationResult<RecordByType['listing']> {
  return parseWithHeader(listingSchema, input);
}

/** Validates input as a transfer record. */
export function parseTransfer(input: unknown): ValidationResult<RecordByType['transfer']> {
  return parseWithHeader(transferSchema, input);
}

const RECORD_PARSERS: RecordParsers = {
  creator: parseCreator,
  registry: parseRegistry,
  creativeWork: parseCreativeWork,
  physicalObject: parsePhysicalObject,
  listing: parseListing,
  transfer: parseTransfer,
};

function isRecordType(value: unknown): value is RecordType {
  return typeof value === 'string' && (RECORD_TYPES as readonly string[]).includes(value);
}

function describeUnknownType(declaredType: string): string {
  const isReserved = (RESERVED_RECORD_TYPES as readonly string[]).includes(declaredType);
  const known = RECORD_TYPES.join(', ');
  return isReserved
    ? `This record type is reserved for a later version of the standard. Version ${SUPPORTED_SPEC_SERIES} knows: ${known}.`
    : `recordType must be one of: ${known}.`;
}

function checkRecordType(input: JsonObject): ValidationIssue | RecordType {
  const declaredType = input.recordType;
  if (declaredType === undefined) {
    return { path: ['recordType'], code: 'required', message: 'This field is required.' };
  }
  if (typeof declaredType !== 'string') {
    return { path: ['recordType'], code: 'invalidType', message: 'recordType must be a string.' };
  }
  return isRecordType(declaredType)
    ? declaredType
    : { path: ['recordType'], code: 'unknownRecordType', message: describeUnknownType(declaredType) };
}

/** Validates input as the record type named in the call; the input's own `recordType` must match. */
export function parseRecordOfType<Type extends RecordType>(recordType: Type, input: unknown): ValidationResult<RecordByType[Type]> {
  return RECORD_PARSERS[recordType](input);
}

/**
 * Validates any record. The version and `recordType` are checked first; the input is then validated only against
 * that record type, so issues refer to the intended type. Never throws for bad input.
 */
export function parseRecord(input: unknown): ValidationResult<OcsRecord> {
  const header = checkHeader(input);
  if (!header.ok) {
    return failure(header.issue);
  }
  const recordTypeOrIssue = checkRecordType(header.object);
  return typeof recordTypeOrIssue === 'string' ? parseRecordOfType(recordTypeOrIssue, input) : failure(recordTypeOrIssue);
}
