import { describe, expect, it } from 'vitest';
import {
  buildCreator,
  buildOneOfEach,
  expectIssue,
  expectOnlyIssue,
  expectValid,
  parseWithField,
  TEST_IDS,
  withField,
  withoutField,
} from '../testSupport/recordBuilders.js';
import type { ValidationResult } from '../validation/issueCodes.js';
import { parseCreator, parseRecord } from '../validation/parseRecord.js';
import { SPEC_VERSION, SPEC_VERSION_PATTERN, SUPPORTED_SPEC_SERIES } from '../version.js';

const EVERY_RECORD = Object.entries(buildOneOfEach());

function parseCreatorWith(field: string, value: unknown): ValidationResult<unknown> {
  return parseWithField('creator', field, value);
}

function parseTimes(createdAt: string, updatedAt: string): ValidationResult<unknown> {
  return parseCreator({ ...buildCreator(), createdAt, updatedAt });
}

describe('envelope fields', () => {
  it.each(EVERY_RECORD)('accepts a minimal %s record', (_recordType, record) => {
    expectValid(parseRecord(record));
  });

  it.each(EVERY_RECORD)('rejects a %s record without createdAt with required at createdAt', (_recordType, record) => {
    expectOnlyIssue(parseRecord(withoutField(record, 'createdAt')), ['createdAt'], 'required');
  });

  it.each(['specVersion', 'id', 'updatedAt'])('reports a missing %s as required', (field) => {
    expectOnlyIssue(parseCreator(withoutField(buildCreator(), field)), [field], 'required');
  });

  it('reports a missing recordType as required when parsed as a specific type', () => {
    expectOnlyIssue(parseCreator(withoutField(buildCreator(), 'recordType')), ['recordType'], 'required');
  });

  it('rejects a recordType that does not match the parser with invalidValue', () => {
    expectOnlyIssue(parseCreatorWith('recordType', 'registry'), ['recordType'], 'invalidValue');
  });

  it('rejects a numeric specVersion with invalidType', () => {
    expectOnlyIssue(parseCreatorWith('specVersion', 0.2), ['specVersion'], 'invalidType');
  });

  it('accepts every optional envelope field', () => {
    expectValid(
      parseCreator({
        ...buildCreator(),
        originRegistryId: TEST_IDS.registry,
        revision: { id: TEST_IDS.revision, number: 2, previousId: TEST_IDS.otherRegistry },
        visibility: 'public',
        privateNotes: 'Met at the spring fair.\nPrefers email.',
        extensions: { 'org.example.app': { importedFrom: 'spreadsheet' } },
      }),
    );
  });

  it.each(['private', 'public'])('accepts the visibility %s', (visibility) => {
    expectValid(parseCreatorWith('visibility', visibility));
  });

  it('rejects an unknown visibility with invalidValue', () => {
    expectOnlyIssue(parseCreatorWith('visibility', 'unlisted'), ['visibility'], 'invalidValue');
  });

  it('rejects an originRegistryId that is not a UUID with invalidFormat', () => {
    expectOnlyIssue(parseCreatorWith('originRegistryId', 'jane-smith-studio'), ['originRegistryId'], 'invalidFormat');
  });

  it.each(EVERY_RECORD)('rejects an undefined top-level field on a %s record with unknownField', (_recordType, record) => {
    expectOnlyIssue(parseRecord(withField(record, 'commissionPercent', 40)), ['commissionPercent'], 'unknownField');
  });
});

describe('revision', () => {
  it('accepts a first revision without previousId', () => {
    expectValid(parseCreatorWith('revision', { id: TEST_IDS.revision, number: 1 }));
  });

  it('rejects revision number 0 with outOfRange', () => {
    expectOnlyIssue(parseCreatorWith('revision', { id: TEST_IDS.revision, number: 0 }), ['revision', 'number'], 'outOfRange');
  });

  it('rejects a fractional revision number with invalidType', () => {
    expectOnlyIssue(parseCreatorWith('revision', { id: TEST_IDS.revision, number: 1.5 }), ['revision', 'number'], 'invalidType');
  });

  it('requires a revision id and number', () => {
    expectOnlyIssue(parseCreatorWith('revision', { number: 1 }), ['revision', 'id'], 'required');
    expectOnlyIssue(parseCreatorWith('revision', { id: TEST_IDS.revision }), ['revision', 'number'], 'required');
  });

  it('rejects fields a revision does not define with unknownField', () => {
    expectIssue(parseCreatorWith('revision', { id: TEST_IDS.revision, number: 1, author: 'Jane' }), ['revision', 'author'], 'unknownField');
  });
});

describe('createdAt and updatedAt', () => {
  it('rejects an updatedAt earlier than createdAt with inconsistent at updatedAt', () => {
    expectOnlyIssue(parseTimes('2026-02-01T00:00:00Z', '2026-01-01T00:00:00Z'), ['updatedAt'], 'inconsistent');
  });

  it('accepts an updatedAt equal to createdAt', () => {
    expectValid(parseTimes('2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'));
  });

  it('compares offsets as instants: 09:00Z is later than 10:00+02:00 (08:00Z)', () => {
    expectValid(parseTimes('2026-01-01T10:00:00+02:00', '2026-01-01T09:00:00Z'));
  });

  it('compares offsets as instants: 10:00+02:00 (08:00Z) is earlier than 09:00Z', () => {
    expectOnlyIssue(parseTimes('2026-01-01T09:00:00Z', '2026-01-01T10:00:00+02:00'), ['updatedAt'], 'inconsistent');
  });

  it('compares fractional seconds', () => {
    expectOnlyIssue(parseTimes('2026-01-01T00:00:00.500Z', '2026-01-01T00:00:00Z'), ['updatedAt'], 'inconsistent');
  });

  it.each(EVERY_RECORD)('applies the rule to a %s record', (_recordType, record) => {
    const reversed = { ...record, createdAt: '2026-02-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
    expectOnlyIssue(parseRecord(reversed), ['updatedAt'], 'inconsistent');
  });
});

describe('spec version', () => {
  it('exports version 0.2.0 in the 0.2 series', () => {
    expect(SPEC_VERSION).toBe('0.2.0');
    expect(SUPPORTED_SPEC_SERIES).toBe('0.2');
  });

  it.each(['0.2.0', '0.2.1', '0.2.7', '0.2.999999'])('the version pattern accepts %s', (version) => {
    expect(SPEC_VERSION_PATTERN.test(version)).toBe(true);
  });

  it.each(['0.2', '0.2.01', '0.3.0', '1.2.0', '0.2.0-beta', '0.2.1000000', ' 0.2.0'])('the version pattern rejects %j', (version) => {
    expect(SPEC_VERSION_PATTERN.test(version)).toBe(false);
  });

  it('accepts a record that declares a later patch version', () => {
    expectValid(parseCreatorWith('specVersion', '0.2.7'));
  });
});
