import type { OcsRecord, RecordByType } from '../records/recordSchemas.js';
import { parseRecord } from '../validation/parseRecord.js';
import type { ValidationResult } from '../validation/issueCodes.js';
import { SPEC_VERSION } from '../version.js';
import type { RecordType } from '../vocabularies.js';
import { type FactoryDeps, resolveFactoryDeps } from './seams.js';

/** Envelope fields the factory fills; a draft never supplies them. */
type FactoryManagedField = 'specVersion' | 'id' | 'createdAt' | 'updatedAt';

/** Fields an update can never change. */
type IdentityField = FactoryManagedField | 'recordType' | 'revision';

/** A new record before the factory fills `specVersion`, `id`, `createdAt` and `updatedAt`. */
export type RecordDraft<Type extends RecordType = RecordType> = Type extends RecordType
  ? Omit<RecordByType[Type], FactoryManagedField>
  : never;

/**
 * Changes to apply to a record. A field set to `undefined` is removed. Identity fields (`id`, `recordType`,
 * `specVersion`, `createdAt`, `updatedAt`, `revision`) are managed by `updateRecord` and ignored if present.
 */
export type RecordChanges<Type extends RecordType = RecordType> = Partial<{
  [Field in Exclude<keyof RecordByType[Type], IdentityField>]: RecordByType[Type][Field] | undefined;
}>;

/** Copies an object without its `undefined`-valued keys, so "set to undefined" means "remove". */
function withoutUndefinedValues(source: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined));
}

function timestamp(deps: FactoryDeps): string {
  return deps.clock.now().toISOString();
}

/**
 * Creates a record from a draft: fills `specVersion`, a new `id`, `createdAt` and `updatedAt`, then validates.
 * Values for those fields in the draft are overwritten.
 */
export function createRecord<Type extends RecordType>(draft: RecordDraft<Type>, deps?: Partial<FactoryDeps>): ValidationResult<RecordByType[Type]>;
export function createRecord(draft: RecordDraft, deps: Partial<FactoryDeps> = {}): ValidationResult<OcsRecord> {
  const resolved = resolveFactoryDeps(deps);
  const now = timestamp(resolved);
  return parseRecord({ ...withoutUndefinedValues(draft), specVersion: SPEC_VERSION, id: resolved.idGenerator.newId(), createdAt: now, updatedAt: now });
}

function nextRevision(record: OcsRecord, deps: FactoryDeps): Pick<OcsRecord, 'revision'> {
  if (record.revision === undefined) {
    return {};
  }
  return { revision: { id: deps.idGenerator.newId(), number: record.revision.number + 1, previousId: record.revision.id } };
}

/**
 * Applies changes to a record and validates the result. Keeps `id`, `recordType`, `specVersion` and `createdAt`,
 * sets `updatedAt` from the clock and, when the record has a revision, starts the next revision linked to it.
 * The input record is not modified.
 */
export function updateRecord<Type extends RecordType>(
  record: RecordByType[Type],
  changes: RecordChanges<Type>,
  deps?: Partial<FactoryDeps>,
): ValidationResult<RecordByType[Type]>;
export function updateRecord(record: OcsRecord, changes: RecordChanges, deps: Partial<FactoryDeps> = {}): ValidationResult<OcsRecord> {
  const resolved = resolveFactoryDeps(deps);
  const identity = { id: record.id, recordType: record.recordType, specVersion: record.specVersion, createdAt: record.createdAt };
  const merged = { ...record, ...changes, ...identity, updatedAt: timestamp(resolved), revision: undefined, ...nextRevision(record, resolved) };
  return parseRecord(withoutUndefinedValues(merged));
}
