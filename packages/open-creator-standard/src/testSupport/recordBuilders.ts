/**
 * Shared test builders: minimal valid records of every type, fixed ids and deterministic factory deps.
 * Excluded from the build (tsconfig.build.json). Every test file uses these instead of its own copies.
 */
import { expect } from 'vitest';
import type { Clock, FactoryDeps, IdGenerator } from '../factory/seams.js';
import type { RecordByType } from '../records/recordSchemas.js';
import type { IssueCode, IssuePathElement, ValidationIssue, ValidationResult } from '../validation/issueCodes.js';
import { parseRecordOfType } from '../validation/parseRecord.js';
import type { RecordType } from '../vocabularies.js';

/** Fixed ids, one per role, so references between built records line up. */
export const TEST_IDS = {
  creator: '0b9e6a3c-1f2d-4c8e-9a7b-3d2e1f0a9b8c',
  registry: '1c0f7b4d-2a3e-4d9f-8b8c-4e3f2a1b0c9d',
  creativeWork: '2d1a8c5e-3b4f-4e0a-9c9d-5f4a3b2c1d0e',
  physicalObject: '3e2b9d6f-4c5a-4f1b-8d0e-6a5b4c3d2e1f',
  listing: '4f3c0e7a-5d6b-4a2c-9e1f-7b6c5d4e3f2a',
  transfer: '5a4d1f8b-6e7c-4b3d-8f2a-8c7d6e5f4a3b',
  revision: '6b5e2a9c-7f8d-4c4e-9a3b-9d8e7f6a5b4c',
  otherRegistry: '7c6f3b0d-8a9e-4d5f-8b4c-0e9f8a7b6c5d',
  image: '8d7a4c1e-9b0f-4e6a-9c5d-1f0a9b8c7d6e',
  secondImage: '9e8b5d2f-0c1a-4f7b-8d6e-2a1b0c9d8e7f',
} as const;

export const TEST_CREATED_AT = '2026-12-01T10:00:00Z';
export const TEST_UPDATED_AT = '2026-12-02T10:00:00Z';

function envelope<Type extends RecordType>(recordType: Type, id: string) {
  return { specVersion: '0.2.0', recordType, id, createdAt: TEST_CREATED_AT, updatedAt: TEST_UPDATED_AT };
}

export function buildCreator(overrides: Partial<RecordByType['creator']> = {}): RecordByType['creator'] {
  return { ...envelope('creator', TEST_IDS.creator), name: 'Jane Smith', ...overrides };
}

export function buildRegistry(overrides: Partial<RecordByType['registry']> = {}): RecordByType['registry'] {
  return { ...envelope('registry', TEST_IDS.registry), name: 'Jane Smith Studio Registry', ...overrides };
}

export function buildCreativeWork(overrides: Partial<RecordByType['creativeWork']> = {}): RecordByType['creativeWork'] {
  return {
    ...envelope('creativeWork', TEST_IDS.creativeWork),
    title: 'Untitled',
    creators: [{ name: 'Jane Smith', creatorRef: { id: TEST_IDS.creator } }],
    ...overrides,
  };
}

export function buildPhysicalObject(overrides: Partial<RecordByType['physicalObject']> = {}): RecordByType['physicalObject'] {
  return { ...envelope('physicalObject', TEST_IDS.physicalObject), workRef: { id: TEST_IDS.creativeWork }, ...overrides };
}

export function buildListing(overrides: Partial<RecordByType['listing']> = {}): RecordByType['listing'] {
  return { ...envelope('listing', TEST_IDS.listing), objectRef: { id: TEST_IDS.physicalObject }, status: 'available', ...overrides };
}

export function buildTransfer(overrides: Partial<RecordByType['transfer']> = {}): RecordByType['transfer'] {
  return {
    ...envelope('transfer', TEST_IDS.transfer),
    objectRef: { id: TEST_IDS.physicalObject },
    transferType: 'sale',
    status: 'completed',
    ...overrides,
  };
}

const MINIMAL_RECORD_BUILDERS: { readonly [Type in RecordType]: () => RecordByType[Type] } = {
  creator: buildCreator,
  registry: buildRegistry,
  creativeWork: buildCreativeWork,
  physicalObject: buildPhysicalObject,
  listing: buildListing,
  transfer: buildTransfer,
};

/** One minimal valid record of every type, keyed by type. */
export function buildOneOfEach(): { readonly [Type in RecordType]: RecordByType[Type] } {
  return {
    creator: buildCreator(),
    registry: buildRegistry(),
    creativeWork: buildCreativeWork(),
    physicalObject: buildPhysicalObject(),
    listing: buildListing(),
    transfer: buildTransfer(),
  };
}

/** Returns a copy of a plain JSON value with `field` removed; for building invalid inputs. */
export function withoutField(record: object, field: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => key !== field));
}

/** Returns a copy of a record with one field replaced by any value, even one the types forbid. */
export function withField(record: object, field: string, value: unknown): Record<string, unknown> {
  return { ...record, [field]: value };
}

/** Parses the minimal record of `recordType` with one field set to any value, using that type's parser. */
export function parseWithField(recordType: RecordType, field: string, value: unknown): ValidationResult<unknown> {
  return parseRecordOfType(recordType, withField(MINIMAL_RECORD_BUILDERS[recordType](), field, value));
}

/** Parses JSON text into an untyped value; `JSON.parse` keeps keys such as `__proto__` as own properties. */
export function parseJson(text: string): unknown {
  const value: unknown = JSON.parse(text);
  return value;
}

/** The JSON text of `record` with `rawMember` (e.g. `"__proto__":{}`) written as its first member. */
export function jsonWithLeadingMember(record: object, rawMember: string): string {
  return `{${rawMember},${JSON.stringify(record).slice(1)}`;
}

/** A copy of `record` with `rawMember` (e.g. `"__proto__":{}`) as its first own property, made through JSON text. */
export function withLeadingJsonMember(record: object, rawMember: string): unknown {
  return parseJson(jsonWithLeadingMember(record, rawMember));
}

/** An id generator that returns the given ids in order and fails loudly when they run out. */
export function sequenceIdGenerator(ids: readonly string[]): IdGenerator {
  let nextIndex = 0;
  return {
    newId: () => {
      const id = ids[nextIndex];
      if (id === undefined) {
        throw new Error(`sequenceIdGenerator: only ${ids.length} ids were provided.`);
      }
      nextIndex += 1;
      return id;
    },
  };
}

export function fixedClock(isoTimestamp: string): Clock {
  return { now: () => new Date(isoTimestamp) };
}

export function fixedDeps(ids: readonly string[], isoTimestamp = '2026-12-19T18:00:00.000Z'): FactoryDeps {
  return { idGenerator: sequenceIdGenerator(ids), clock: fixedClock(isoTimestamp) };
}

/** Asserts a successful result and returns its value. */
export function expectValid<Value>(result: ValidationResult<Value>): Value {
  if (!result.ok) {
    expect.fail(`Expected a valid result, got issues: ${JSON.stringify(result.issues)}`);
  }
  return result.value;
}

/** Asserts a failed result and returns its issues. */
export function expectInvalid(result: ValidationResult<unknown>): readonly ValidationIssue[] {
  if (result.ok) {
    expect.fail('Expected validation issues, but the input was accepted.');
  }
  return result.issues;
}

/** Asserts that the result failed with an issue of this code at exactly this path. */
export function expectIssue(result: ValidationResult<unknown>, path: readonly IssuePathElement[], code: IssueCode): void {
  const issues = expectInvalid(result);
  expect(issues).toContainEqual(expect.objectContaining({ path, code }));
}

/** Asserts that the result failed with exactly one issue, of this code at this path. */
export function expectOnlyIssue(result: ValidationResult<unknown>, path: readonly IssuePathElement[], code: IssueCode): void {
  const issues = expectInvalid(result);
  expect(issues).toEqual([expect.objectContaining({ path, code })]);
}
