import { describe, expect, it } from 'vitest';
import { expectOnlyIssue, expectValid, parseWithField } from '../testSupport/recordBuilders.js';
import type { IssuePathElement, ValidationResult } from '../validation/issueCodes.js';
import { edtfSchema } from './edtfSchema.js';

const DATE_PATH = ['date'];

function parseTransferDate(date: unknown): ValidationResult<unknown> {
  return parseWithField('transfer', 'date', date);
}

describe('edtfSchema', () => {
  it.each([
    '1985',
    '1985-04',
    '1985-04-12',
    '1985~',
    '1985?',
    '1985%',
    '198X',
    '19XX',
    '1985-XX',
    '1985-04-XX',
    '2024-02-29',
    '2025-11/2026-01',
    '2026-11-03/..',
    '../2026',
    '/2026',
    '2026/',
    '1985-04-12%/1985-04-13%',
  ])('accepts %s', (date) => {
    expectValid(parseTransferDate(date));
  });

  it.each([
    ['free text', 'circa 1985'],
    ['a plural decade', '1985s'],
    ['a two-digit year', '85'],
    ['month 13', '1985-13'],
    ['day 32', '1985-04-32'],
    ['a season', '1985-21'],
    ['a time', '1985-04-12T10:00'],
    ['a Y-prefixed year', 'Y1985'],
    ['a negative year', '-1985'],
    ['both ends unknown', '/'],
    ['both ends open', '../..'],
    ['two slashes', '1985/1986/1987'],
    ['an empty string', ''],
  ])('rejects %s with exactly one invalidFormat issue', (_name, date) => {
    expectOnlyIssue(parseTransferDate(date), DATE_PATH, 'invalidFormat');
  });

  it.each(['2026-02-29', '1900-02-29', '2026-04-31'])(
    'rejects %s, which matches the pattern but is not a calendar day, with the parser code invalidFormat',
    (date) => {
      expect(edtfSchema.safeParse(date).success).toBe(false);
      expectOnlyIssue(parseTransferDate(date), DATE_PATH, 'invalidFormat');
    },
  );

  it.each(['2026/2025', '2026-03-01/2026-02-28', '1985-04-12/1985-04-11'])('rejects the reversed interval %s with inconsistent', (date) => {
    expectOnlyIssue(parseTransferDate(date), DATE_PATH, 'inconsistent');
  });

  it.each(['2026-02/2026-02-15', '2026-02-15/2026-02', '2026/2026'])('accepts the overlapping interval %s', (date) => {
    expectValid(parseTransferDate(date));
  });

  it('rejects 26 characters with exactly one tooLong issue, before the pattern runs', () => {
    expectOnlyIssue(parseTransferDate('x'.repeat(26)), DATE_PATH, 'tooLong');
    expectOnlyIssue(parseTransferDate('1985-04-12/1985-04-12/1985'), DATE_PATH, 'tooLong');
  });

  it('rejects 25 characters by pattern, not by length', () => {
    expectOnlyIssue(parseTransferDate('x'.repeat(25)), DATE_PATH, 'invalidFormat');
  });

  it('rejects a number with invalidType', () => {
    expectOnlyIssue(parseTransferDate(1985), DATE_PATH, 'invalidType');
  });

  it.each<{ readonly field: string; readonly path: readonly IssuePathElement[]; readonly parseWith: (date: string) => ValidationResult<unknown> }>([
    { field: 'transfer.date', path: ['date'], parseWith: (date) => parseTransferDate(date) },
    { field: 'creator.birthDate', path: ['birthDate'], parseWith: (date) => parseWithField('creator', 'birthDate', date) },
    { field: 'creator.deathDate', path: ['deathDate'], parseWith: (date) => parseWithField('creator', 'deathDate', date) },
    {
      field: 'creativeWork.creation.date',
      path: ['creation', 'date'],
      parseWith: (date) => parseWithField('creativeWork', 'creation', { date }),
    },
    {
      field: 'physicalObject.condition.assessedOn',
      path: ['condition', 'assessedOn'],
      parseWith: (date) => parseWithField('physicalObject', 'condition', { assessedOn: date }),
    },
  ])('the EDTF field $field accepts 1985~ and rejects 2026-02-29', ({ path, parseWith }) => {
    expectValid(parseWith('1985~'));
    expectOnlyIssue(parseWith('2026-02-29'), path, 'invalidFormat');
  });
});
