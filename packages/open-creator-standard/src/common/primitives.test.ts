import { describe, expect, it } from 'vitest';
import { expectOnlyIssue, expectValid, parseWithField, TEST_IDS } from '../testSupport/recordBuilders.js';
import type { IssuePathElement, ValidationResult } from '../validation/issueCodes.js';
import { languageTagSchema, positiveInteger, timestampSchema, uuidSchema } from './primitives.js';

const UPPERCASE_ID = TEST_IDS.creator.toUpperCase();

/** A valid lowercase UUID with the given version digit and variant character. */
function uuidWith(version: string, variant = '9'): string {
  return `0b9e6a3c-1f2d-${version}c8e-${variant}a7b-3d2e1f0a9b8c`;
}

/** A valid RFC 3339 timestamp, 2026-12-01T10:00:00.000…Z, whose fractional second has `digitCount` digits (21 + digitCount characters). */
function timestampWithFractionDigits(digitCount: number): string {
  return `2026-12-01T10:00:00.${'0'.repeat(digitCount)}Z`;
}

function parseLanguage(language: unknown): ValidationResult<unknown> {
  return parseWithField('creativeWork', 'alternateTitles', [{ title: 'Sans titre', language }]);
}

describe('UUIDs', () => {
  it.each(['1', '2', '3', '4', '5', '6', '7', '8'])('accepts a lowercase UUID of version %s', (version) => {
    expect(uuidSchema.safeParse(uuidWith(version)).success).toBe(true);
  });

  it.each(['8', '9', 'a', 'b'])('accepts the RFC variant character %s', (variant) => {
    expect(uuidSchema.safeParse(uuidWith('4', variant)).success).toBe(true);
  });

  it.each([
    ['version 0', uuidWith('0')],
    ['version 9', uuidWith('9')],
    ['a non-RFC variant (7)', uuidWith('4', '7')],
    ['a non-RFC variant (c)', uuidWith('4', 'c')],
    ['the nil UUID', '00000000-0000-0000-0000-000000000000'],
    ['the max UUID', 'ffffffff-ffff-ffff-ffff-ffffffffffff'],
    ['uppercase letters', UPPERCASE_ID],
    ['one uppercase letter', TEST_IDS.creator.replace('b', 'B')],
    ['no hyphens', TEST_IDS.creator.replaceAll('-', '')],
    ['braces', `{${TEST_IDS.creator}}`],
    ['a urn:uuid: prefix', `urn:uuid:${TEST_IDS.creator}`],
    ['surrounding whitespace', ` ${TEST_IDS.creator} `],
    ['a missing digit', TEST_IDS.creator.slice(0, -1)],
    ['an extra digit', `${TEST_IDS.creator}0`],
    ['a non-hex letter', TEST_IDS.creator.replace('b', 'g')],
  ])('rejects %s', (_name, candidate) => {
    expect(uuidSchema.safeParse(candidate).success).toBe(false);
  });

  it('rejects an uppercase record id with invalidFormat at id', () => {
    expectOnlyIssue(parseWithField('creator', 'id', UPPERCASE_ID), ['id'], 'invalidFormat');
  });

  it('rejects a numeric record id with invalidType at id', () => {
    expectOnlyIssue(parseWithField('creator', 'id', 42), ['id'], 'invalidType');
  });

  it('accepts a record id of a version other than 4', () => {
    expectValid(parseWithField('creator', 'id', uuidWith('7')));
  });

  it.each<{ readonly field: string; readonly path: readonly IssuePathElement[]; readonly parseWith: () => ValidationResult<unknown> }>([
    {
      field: 'originRegistryId',
      path: ['originRegistryId'],
      parseWith: () => parseWithField('creator', 'originRegistryId', UPPERCASE_ID),
    },
    {
      field: 'revision.id',
      path: ['revision', 'id'],
      parseWith: () => parseWithField('creator', 'revision', { id: UPPERCASE_ID, number: 1 }),
    },
    {
      field: 'revision.previousId',
      path: ['revision', 'previousId'],
      parseWith: () => parseWithField('creator', 'revision', { id: TEST_IDS.revision, number: 2, previousId: UPPERCASE_ID }),
    },
    {
      field: 'image id',
      path: ['images', 0, 'id'],
      parseWith: () => parseWithField('creativeWork', 'images', [{ id: UPPERCASE_ID, uri: 'assets/front.jpg' }]),
    },
    {
      field: 'reference id',
      path: ['workRef', 'id'],
      parseWith: () => parseWithField('physicalObject', 'workRef', { id: UPPERCASE_ID }),
    },
    {
      field: 'reference registryId',
      path: ['workRef', 'registryId'],
      parseWith: () => parseWithField('physicalObject', 'workRef', { id: TEST_IDS.creativeWork, registryId: UPPERCASE_ID }),
    },
  ])('rejects an uppercase UUID in $field with invalidFormat', ({ path, parseWith }) => {
    expectOnlyIssue(parseWith(), path, 'invalidFormat');
  });
});

describe('timestamps', () => {
  it.each([
    '2026-12-19T18:00:00Z',
    '2026-12-19T18:00:00.123Z',
    '2026-12-19T18:00:00+02:00',
    '2026-12-19T18:00:00-05:30',
    '2024-02-29T00:00:00Z',
  ])('accepts the RFC 3339 timestamp %s', (timestamp) => {
    expect(timestampSchema.safeParse(timestamp).success).toBe(true);
  });

  it.each([
    ['no offset', '2026-12-19T18:00:00'],
    ['a date only', '2026-12-19'],
    ['a space instead of T', '2026-12-19 18:00:00Z'],
    ['no seconds', '2026-12-19T18:00Z'],
    ['an offset without a colon', '2026-12-19T18:00:00+0200'],
    ['an impossible day', '2026-02-30T00:00:00Z'],
    ['hour 24', '2026-12-19T24:00:00Z'],
    ['an HTTP date', 'Sat, 19 Dec 2026 18:00:00 GMT'],
    ['epoch milliseconds as a string', '1766167200000'],
  ])('rejects a timestamp with %s', (_name, timestamp) => {
    expect(timestampSchema.safeParse(timestamp).success).toBe(false);
  });

  it('rejects a date-only createdAt with invalidFormat at createdAt', () => {
    expectOnlyIssue(parseWithField('creator', 'createdAt', '2026-12-01'), ['createdAt'], 'invalidFormat');
  });

  it('rejects epoch milliseconds in createdAt with invalidType', () => {
    expectOnlyIssue(parseWithField('creator', 'createdAt', 1_764_583_200_000), ['createdAt'], 'invalidType');
  });

  it('accepts a well-formed 64-character createdAt (the maximum)', () => {
    const timestamp = timestampWithFractionDigits(43);
    expect(timestamp).toHaveLength(64);
    expectValid(parseWithField('creator', 'createdAt', timestamp));
  });

  it('rejects a well-formed 65-character createdAt with only tooLong at createdAt', () => {
    const timestamp = timestampWithFractionDigits(44);
    expect(timestamp).toHaveLength(65);
    expectOnlyIssue(parseWithField('creator', 'createdAt', timestamp), ['createdAt'], 'tooLong');
  });

  it('applies the 64-character limit to every timestamp: a 65-character image capturedAt is tooLong', () => {
    const images = [{ id: TEST_IDS.image, uri: 'assets/front.jpg', capturedAt: timestampWithFractionDigits(44) }];
    expectOnlyIssue(parseWithField('creativeWork', 'images', images), ['images', 0, 'capturedAt'], 'tooLong');
  });

  it('rejects an image capturedAt without an offset with invalidFormat', () => {
    const images = [{ id: TEST_IDS.image, uri: 'assets/front.jpg', capturedAt: '2026-12-01T10:00:00' }];
    expectOnlyIssue(parseWithField('creativeWork', 'images', images), ['images', 0, 'capturedAt'], 'invalidFormat');
  });
});

describe('BCP 47 language tags', () => {
  it.each(['en', 'fr-CA', 'zh-Hant', 'es-419', 'sr-Latn-RS', 'gsw', 'de-CH-1996'])('accepts %s', (tag) => {
    expect(languageTagSchema.safeParse(tag).success).toBe(true);
  });

  it.each([
    ['a one-letter language', 'e'],
    ['a language name', 'english'],
    ['an underscore', 'en_US'],
    ['a trailing hyphen', 'en-'],
    ['a leading hyphen', '-en'],
    ['an empty subtag', 'en--US'],
    ['digits only', '123'],
    ['a space', 'fr CA'],
    ['a subtag longer than eight characters', 'en-abcdefghi'],
  ])('rejects %s', (_name, tag) => {
    expect(languageTagSchema.safeParse(tag).success).toBe(false);
  });

  it('accepts a valid tag in a record', () => {
    expectValid(parseLanguage('fr'));
  });

  it('rejects an invalid tag with invalidFormat at its path', () => {
    expectOnlyIssue(parseLanguage('french'), ['alternateTitles', 0, 'language'], 'invalidFormat');
  });

  it('accepts a 35-character tag and rejects 38 characters with tooLong only', () => {
    const thirtyFive = `en${'-abcdefgh'.repeat(3)}-abcde`;
    const thirtyEight = `en${'-abcdefgh'.repeat(4)}`;
    expect(thirtyFive).toHaveLength(35);
    expectValid(parseLanguage(thirtyFive));
    expectOnlyIssue(parseLanguage(thirtyEight), ['alternateTitles', 0, 'language'], 'tooLong');
  });
});

describe('positiveInteger', () => {
  const upToTen = positiveInteger(10);

  it.each([1, 5, 10])('accepts %d', (value) => {
    expect(upToTen.safeParse(value).success).toBe(true);
  });

  it.each([
    ['zero', 0],
    ['a negative number', -1],
    ['a number above the maximum', 11],
    ['a fraction', 1.5],
    ['a numeric string', '3'],
    ['NaN', Number.NaN],
  ])('rejects %s', (_name, value) => {
    expect(upToTen.safeParse(value).success).toBe(false);
  });
});
