import { describe, it, expect } from 'vitest';
import {
  EDTF_MAX_LENGTH,
  EDTF_PATTERN,
  edtfBounds,
  parseEdtf,
  type EdtfDate,
  type EdtfEndpoint,
  type EdtfParseFailure,
  type EdtfPrecision,
  type EdtfQualifier,
  type EdtfValue,
} from './parseEdtf.js';

interface AcceptedDateCase {
  readonly text: string;
  readonly precision: EdtfPrecision;
  readonly qualifier: EdtfQualifier | null;
  readonly hasUnspecifiedDigits: boolean;
  readonly earliest: string;
  readonly latest: string;
}

interface AcceptedIntervalCase {
  readonly text: string;
  readonly startKind: EdtfEndpoint['kind'];
  readonly endKind: EdtfEndpoint['kind'];
  readonly earliest: string | null;
  readonly latest: string | null;
}

interface LabelledInput {
  readonly label: string;
  readonly text: string;
}

const ACCEPTED_DATES: readonly AcceptedDateCase[] = [
  { text: '1985', precision: 'year', qualifier: null, hasUnspecifiedDigits: false, earliest: '1985-01-01', latest: '1985-12-31' },
  { text: '1985~', precision: 'year', qualifier: 'approximate', hasUnspecifiedDigits: false, earliest: '1985-01-01', latest: '1985-12-31' },
  { text: '1985?', precision: 'year', qualifier: 'uncertain', hasUnspecifiedDigits: false, earliest: '1985-01-01', latest: '1985-12-31' },
  { text: '1985%', precision: 'year', qualifier: 'uncertainApproximate', hasUnspecifiedDigits: false, earliest: '1985-01-01', latest: '1985-12-31' },
  { text: '0000', precision: 'year', qualifier: null, hasUnspecifiedDigits: false, earliest: '0000-01-01', latest: '0000-12-31' },
  { text: '9999', precision: 'year', qualifier: null, hasUnspecifiedDigits: false, earliest: '9999-01-01', latest: '9999-12-31' },
  { text: '2026-04', precision: 'month', qualifier: null, hasUnspecifiedDigits: false, earliest: '2026-04-01', latest: '2026-04-30' },
  { text: '2026-02', precision: 'month', qualifier: null, hasUnspecifiedDigits: false, earliest: '2026-02-01', latest: '2026-02-28' },
  { text: '2024-02', precision: 'month', qualifier: null, hasUnspecifiedDigits: false, earliest: '2024-02-01', latest: '2024-02-29' },
  { text: '2026-12~', precision: 'month', qualifier: 'approximate', hasUnspecifiedDigits: false, earliest: '2026-12-01', latest: '2026-12-31' },
  { text: '2026-12-05', precision: 'day', qualifier: null, hasUnspecifiedDigits: false, earliest: '2026-12-05', latest: '2026-12-05' },
  { text: '2024-02-29', precision: 'day', qualifier: null, hasUnspecifiedDigits: false, earliest: '2024-02-29', latest: '2024-02-29' },
  { text: '2026-11-03%', precision: 'day', qualifier: 'uncertainApproximate', hasUnspecifiedDigits: false, earliest: '2026-11-03', latest: '2026-11-03' },
  { text: '198X', precision: 'year', qualifier: null, hasUnspecifiedDigits: true, earliest: '1980-01-01', latest: '1989-12-31' },
  { text: '19XX', precision: 'year', qualifier: null, hasUnspecifiedDigits: true, earliest: '1900-01-01', latest: '1999-12-31' },
  { text: '198X~', precision: 'year', qualifier: 'approximate', hasUnspecifiedDigits: true, earliest: '1980-01-01', latest: '1989-12-31' },
  { text: '00XX', precision: 'year', qualifier: null, hasUnspecifiedDigits: true, earliest: '0000-01-01', latest: '0099-12-31' },
  { text: '1985-XX', precision: 'month', qualifier: null, hasUnspecifiedDigits: true, earliest: '1985-01-01', latest: '1985-12-31' },
  { text: '1985-XX?', precision: 'month', qualifier: 'uncertain', hasUnspecifiedDigits: true, earliest: '1985-01-01', latest: '1985-12-31' },
  { text: '1985-05-XX', precision: 'day', qualifier: null, hasUnspecifiedDigits: true, earliest: '1985-05-01', latest: '1985-05-31' },
  { text: '1900-02-XX', precision: 'day', qualifier: null, hasUnspecifiedDigits: true, earliest: '1900-02-01', latest: '1900-02-28' },
  { text: '2000-02-XX', precision: 'day', qualifier: null, hasUnspecifiedDigits: true, earliest: '2000-02-01', latest: '2000-02-29' },
  { text: '1985-XX-XX', precision: 'day', qualifier: null, hasUnspecifiedDigits: true, earliest: '1985-01-01', latest: '1985-12-31' },
  { text: '1985-XX-XX%', precision: 'day', qualifier: 'uncertainApproximate', hasUnspecifiedDigits: true, earliest: '1985-01-01', latest: '1985-12-31' },
];

const ACCEPTED_INTERVALS: readonly AcceptedIntervalCase[] = [
  { text: '1985/1990', startKind: 'date', endKind: 'date', earliest: '1985-01-01', latest: '1990-12-31' },
  { text: '2026-11-03/..', startKind: 'date', endKind: 'open', earliest: '2026-11-03', latest: null },
  { text: '../1990', startKind: 'open', endKind: 'date', earliest: null, latest: '1990-12-31' },
  { text: '1985/', startKind: 'date', endKind: 'unknown', earliest: '1985-01-01', latest: null },
  { text: '/1990-05-XX', startKind: 'unknown', endKind: 'date', earliest: null, latest: '1990-05-31' },
  { text: '19XX/', startKind: 'date', endKind: 'unknown', earliest: '1900-01-01', latest: null },
  { text: '2025-06/2025', startKind: 'date', endKind: 'date', earliest: '2025-06-01', latest: '2025-12-31' },
  { text: '2025/2025-06', startKind: 'date', endKind: 'date', earliest: '2025-01-01', latest: '2025-06-30' },
  { text: '1985/1985', startKind: 'date', endKind: 'date', earliest: '1985-01-01', latest: '1985-12-31' },
  { text: '2026-06-01/2026-06-01', startKind: 'date', endKind: 'date', earliest: '2026-06-01', latest: '2026-06-01' },
  { text: '198X/1985', startKind: 'date', endKind: 'date', earliest: '1980-01-01', latest: '1985-12-31' },
  { text: '1980/198X', startKind: 'date', endKind: 'date', earliest: '1980-01-01', latest: '1989-12-31' },
  { text: '1985~/1990?', startKind: 'date', endKind: 'date', earliest: '1985-01-01', latest: '1990-12-31' },
  { text: '2024-02-29/..', startKind: 'date', endKind: 'open', earliest: '2024-02-29', latest: null },
  { text: '2026-12-05%/2026-12-31%', startKind: 'date', endKind: 'date', earliest: '2026-12-05', latest: '2026-12-31' },
];

const INCONSISTENT_INTERVALS: readonly string[] = [
  '2026/2025',
  '2026-06/2026-05',
  '2026-06-02/2026-06-01',
  '199X/1985',
  '2000~/1999?',
  '2026-01-XX/2025-XX-XX',
  '2025-12-31/2025-01',
];

const REJECTED_UNSPECIFIED_DIGITS: readonly string[] = [
  'XXXX', '1XXX', 'X985', '1X85', '19X5', '1985-X1', '1985-1X', '1985-05-X1', '1985-05-1X',
  '1985-XX-05', '198X-05', '19XX-05-01', '198X-XX', '1985-XX-X',
];

const REJECTED_CALENDAR: readonly string[] = [
  '2026-02-29', '2026-02-30', '2026-04-31', '2026-06-31', '2026-09-31', '2026-11-31',
  '2026-13', '2026-00', '2026-01-00', '2026-01-32', '1900-02-29', '2100-02-29',
];

const REJECTED_UNSUPPORTED_FEATURES: readonly string[] = [
  '2026-12-05T10:00', '2026-12-05T10:00:00Z', '2026-12-05 10:00', 'T10:00',
  '2026-21', '2026-24', '2026-41', '2026-21~',
  '-1985', '-0001', '-1985/1990',
  'Y1985', 'Y12345', 'Y-12345', 'Y170000002',
  '1985-05~-01', '?1985', '~1985', '1985?~', '1985~?', '1985??',
  '{1985,1990}', '[1985..1990]', '1985..1990',
];

const REJECTED_WHITESPACE_AND_CASE: readonly string[] = [
  ' 1985', '1985 ', '19 85', '1985 /1990', '1985/ 1990', '\t1985', '1985\n', '1985\u00A0',
  '198x', '19xx', '1985-xx', '1985-05-xx', '1985-xx-xx',
];

const REJECTED_MALFORMED: readonly string[] = [
  '', 'circa 1985', 'c. 1985', '1985s', '85', '198', '19850', '1985-5', '1985-05-5', '1985-005',
  '1985-05-05-05', '1985--05', '1985-', '1985-05-', '1985/05/05', '05/05/1985', '1985.05.05',
];

const REJECTED_INTERVALS: readonly string[] = [
  '/', '../..', '/..', '../', '..', '...', '.../1990', './1990', '1985/.', '1985/...',
  '1985/1990/1995', '1985//1990', '//1985', '1985//', '2026-02-29/2027', '1985/2026-04-31', '1985/1990x',
];

const ODD_INPUTS: readonly LabelledInput[] = [
  { label: '1,000 characters', text: 'x'.repeat(1000) },
  { label: '1,000 digits', text: '1'.repeat(1000) },
  { label: '50 slashes', text: '/'.repeat(50) },
  { label: 'repeated interval starts', text: '1985/'.repeat(200) },
  { label: 'repeated open ends', text: '..'.repeat(500) },
  { label: 'emoji prefix', text: '\u{1F3A8}1985' },
  { label: 'emoji run', text: '\u{1F3A8}'.repeat(12) },
  { label: 'lone surrogate', text: '\uD800' },
  { label: 'NUL character', text: '\u0000' },
  { label: 'zero-width space', text: '1985\u200B' },
  { label: 'right-to-left override', text: '\u202E1985' },
  { label: 'combining mark', text: '1985\u0301' },
  { label: 'fullwidth digits', text: '\uFF11\uFF19\uFF18\uFF15' },
  { label: 'Arabic-Indic digits', text: '\u0661\u0669\u0668\u0665' },
  { label: 'prototype key', text: '__proto__' },
  { label: 'constructor', text: 'constructor' },
  { label: 'lone qualifier', text: '?' },
  { label: 'lone dash', text: '-' },
  { label: 'lone X', text: 'X' },
];

const MONTH_END_CASES = [1900, 2000, 2023, 2024].flatMap((year) =>
  Array.from({ length: 12 }, (_unusedValue, monthIndex) => monthEndCase(year, monthIndex + 1)),
);

/** Builds expected month-end strings using the platform calendar as an independent oracle (years >= 100 only). */
function monthEndCase(year: number, month: number): { readonly month: string; readonly lastDay: string; readonly dayAfter: string } {
  const lastDayNumber = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthText = `${year}-${String(month).padStart(2, '0')}`;
  return {
    month: monthText,
    lastDay: `${monthText}-${String(lastDayNumber).padStart(2, '0')}`,
    dayAfter: `${monthText}-${String(lastDayNumber + 1).padStart(2, '0')}`,
  };
}

function acceptedValue(text: string): EdtfValue {
  const result = parseEdtf(text);
  if (!result.ok) throw new Error(`Expected "${text}" to be accepted, got ${result.reason}: ${result.message}`);
  return result.value;
}

function rejection(text: string): EdtfParseFailure {
  const result = parseEdtf(text);
  if (result.ok) throw new Error(`Expected "${text}" to be rejected`);
  return result;
}

function expectInvalidFormat(text: string): void {
  const failure = rejection(text);
  expect(failure.reason).toBe('invalidFormat');
  expect(failure.message.length).toBeGreaterThan(0);
}

const ACCEPTED_SAMPLES: readonly string[] = [
  ...ACCEPTED_DATES.map((sample) => sample.text),
  ...ACCEPTED_INTERVALS.map((sample) => sample.text),
  ...MONTH_END_CASES.flatMap((sample) => [sample.month, sample.lastDay]),
];

const ALL_SAMPLES: readonly string[] = [
  ...ACCEPTED_SAMPLES,
  ...INCONSISTENT_INTERVALS,
  ...REJECTED_UNSPECIFIED_DIGITS,
  ...REJECTED_CALENDAR,
  ...REJECTED_UNSUPPORTED_FEATURES,
  ...REJECTED_WHITESPACE_AND_CASE,
  ...REJECTED_MALFORMED,
  ...REJECTED_INTERVALS,
  ...ODD_INPUTS.map((sample) => sample.text),
  ...MONTH_END_CASES.map((sample) => sample.dayAfter),
];

describe('parseEdtf dates', () => {
  it.each(ACCEPTED_DATES)(
    'accepts $text as $precision precision',
    ({ text, precision, qualifier, hasUnspecifiedDigits, earliest, latest }) => {
      expect(parseEdtf(text)).toEqual({
        ok: true,
        value: { kind: 'date', date: { text, precision, qualifier, hasUnspecifiedDigits, earliest, latest } },
      });
    },
  );

  it('accepts circa 1985 as an approximate year covering the whole year (spec scenario "Circa")', () => {
    expect(acceptedValue('1985~')).toMatchObject({
      kind: 'date',
      date: { qualifier: 'approximate', earliest: '1985-01-01', latest: '1985-12-31' },
    });
  });

  it('accepts the decade 198X covering 1980-01-01 to 1989-12-31 (spec scenario "Decade")', () => {
    expect(edtfBounds(acceptedValue('198X'))).toEqual({ earliest: '1980-01-01', latest: '1989-12-31' });
  });
});

describe('parseEdtf calendar', () => {
  it.each([
    { text: '2024-02-29', isLeapDay: true },
    { text: '2026-02-29', isLeapDay: false },
    { text: '1900-02-29', isLeapDay: false },
    { text: '2000-02-29', isLeapDay: true },
    { text: '2100-02-29', isLeapDay: false },
    { text: '2400-02-29', isLeapDay: true },
    { text: '1600-02-29', isLeapDay: true },
    { text: '0000-02-29', isLeapDay: true },
    { text: '0004-02-29', isLeapDay: true },
    { text: '0100-02-29', isLeapDay: false },
  ])('applies the Gregorian leap-year rule to $text (leap day exists: $isLeapDay)', ({ text, isLeapDay }) => {
    expect(parseEdtf(text).ok).toBe(isLeapDay);
  });

  it.each(MONTH_END_CASES)('accepts the last day of $month and covers the month up to it', ({ month, lastDay }) => {
    expect(edtfBounds(acceptedValue(lastDay))).toEqual({ earliest: lastDay, latest: lastDay });
    expect(edtfBounds(acceptedValue(month))).toEqual({ earliest: `${month}-01`, latest: lastDay });
  });

  it.each(MONTH_END_CASES)('rejects the day after the end of $month', ({ dayAfter }) => {
    expectInvalidFormat(dayAfter);
  });

  it.each(REJECTED_CALENDAR)('rejects the impossible date %j as invalidFormat', (text) => {
    expectInvalidFormat(text);
  });
});

describe('parseEdtf rejections', () => {
  it.each(REJECTED_UNSPECIFIED_DIGITS)('rejects unsupported unspecified digits %j', (text) => {
    expectInvalidFormat(text);
  });

  it.each(REJECTED_UNSUPPORTED_FEATURES)('rejects times, seasons, negative or Y years and other EDTF features: %j', (text) => {
    expectInvalidFormat(text);
  });

  it.each(REJECTED_WHITESPACE_AND_CASE)('rejects whitespace and lowercase x: %j', (text) => {
    expectInvalidFormat(text);
  });

  it.each(REJECTED_MALFORMED)('rejects malformed text %j', (text) => {
    expectInvalidFormat(text);
  });

  it('does not echo the rejected input in the message', () => {
    expect(rejection('private note 1985').message).not.toContain('private note');
  });
});

describe('parseEdtf intervals', () => {
  it.each(ACCEPTED_INTERVALS)(
    'accepts $text with a $startKind start and a $endKind end',
    ({ text, startKind, endKind, earliest, latest }) => {
      const value = acceptedValue(text);
      expect(value).toMatchObject({ kind: 'interval', start: { kind: startKind }, end: { kind: endKind } });
      expect(edtfBounds(value)).toEqual({ earliest, latest });
    },
  );

  it('keeps each side exactly as written, including its qualifier', () => {
    expect(acceptedValue('1985~/1990-05?')).toEqual({
      kind: 'interval',
      start: { kind: 'date', date: { text: '1985~', precision: 'year', qualifier: 'approximate', hasUnspecifiedDigits: false, earliest: '1985-01-01', latest: '1985-12-31' } },
      end: { kind: 'date', date: { text: '1990-05?', precision: 'month', qualifier: 'uncertain', hasUnspecifiedDigits: false, earliest: '1990-05-01', latest: '1990-05-31' } },
    });
  });

  it('accepts a work in progress with an open end (spec scenario "Work in progress")', () => {
    expect(acceptedValue('2026-11-03/..')).toMatchObject({ kind: 'interval', end: { kind: 'open' } });
  });

  it.each(INCONSISTENT_INTERVALS)('rejects the reversed interval %j as inconsistent', (text) => {
    const failure = rejection(text);
    expect(failure.reason).toBe('inconsistent');
    expect(failure.message.length).toBeGreaterThan(0);
  });

  it.each(REJECTED_INTERVALS)('rejects the malformed interval %j as invalidFormat', (text) => {
    expectInvalidFormat(text);
  });
});

describe('edtfBounds', () => {
  it.each([
    { text: '1985~', earliest: '1985-01-01', latest: '1985-12-31' },
    { text: '19XX', earliest: '1900-01-01', latest: '1999-12-31' },
    { text: '2024-02', earliest: '2024-02-01', latest: '2024-02-29' },
    { text: '1985-05-XX', earliest: '1985-05-01', latest: '1985-05-31' },
    { text: '2026-12-05', earliest: '2026-12-05', latest: '2026-12-05' },
    { text: '1985/1990-06', earliest: '1985-01-01', latest: '1990-06-30' },
    { text: '2026-11-03/..', earliest: '2026-11-03', latest: null },
    { text: '../1990', earliest: null, latest: '1990-12-31' },
    { text: '/1990-05-XX', earliest: null, latest: '1990-05-31' },
    { text: '19XX/', earliest: '1900-01-01', latest: null },
  ])('returns $earliest to $latest for $text', ({ text, earliest, latest }) => {
    expect(edtfBounds(acceptedValue(text))).toEqual({ earliest, latest });
  });

  it('works on values built without parsing', () => {
    const date: EdtfDate = { text: '1985', precision: 'year', qualifier: null, hasUnspecifiedDigits: false, earliest: '1985-01-01', latest: '1985-12-31' };
    expect(edtfBounds({ kind: 'interval', start: { kind: 'unknown' }, end: { kind: 'date', date } })).toEqual({ earliest: null, latest: '1985-12-31' });
    expect(edtfBounds({ kind: 'interval', start: { kind: 'date', date }, end: { kind: 'open' } })).toEqual({ earliest: '1985-01-01', latest: null });
  });
});

describe('EDTF_MAX_LENGTH', () => {
  it('is 25 characters', () => {
    expect(EDTF_MAX_LENGTH).toBe(25);
  });

  it('accepts the longest supported form (23 characters)', () => {
    const longest = '2026-12-05%/2026-12-31%';
    expect(longest).toHaveLength(23);
    expect(parseEdtf(longest).ok).toBe(true);
  });

  it.each([26, 100, 1000])('rejects %i characters on length', (length) => {
    const failure = rejection('1'.repeat(length));
    expect(failure.reason).toBe('invalidFormat');
    expect(failure.message).toContain(`${EDTF_MAX_LENGTH} characters`);
  });

  it('does not report a length problem for exactly 25 characters', () => {
    expect(rejection('1'.repeat(EDTF_MAX_LENGTH)).message).not.toContain(`${EDTF_MAX_LENGTH} characters`);
  });
});

describe('EDTF_PATTERN', () => {
  it('has no flags, so its source works unchanged as a JSON Schema pattern', () => {
    expect(EDTF_PATTERN.flags).toBe('');
  });

  it.each(ACCEPTED_SAMPLES)('matches the accepted value %j', (text) => {
    expect(parseEdtf(text).ok).toBe(true);
    expect(EDTF_PATTERN.test(text)).toBe(true);
  });

  it.each(ACCEPTED_SAMPLES)('matches %j when compiled in Unicode mode, as Ajv compiles it', (text) => {
    expect(new RegExp(EDTF_PATTERN.source, 'u').test(text)).toBe(true);
  });

  it('is never stricter than parseEdtf on any sample', () => {
    const acceptedButUnmatched = ALL_SAMPLES.filter((text) => parseEdtf(text).ok && !EDTF_PATTERN.test(text));
    expect(acceptedButUnmatched).toEqual([]);
  });

  it.each(['2026-02-29', '2026-04-31', '2026/2025', '199X/1985'])(
    'matches the code-only violation %j, because calendar validity and interval order are checked in code',
    (text) => {
      expect(EDTF_PATTERN.test(text)).toBe(true);
      expect(parseEdtf(text).ok).toBe(false);
    },
  );

  it.each(['', '/', '../..', '/..', '../', 'circa 1985', '1985-XX-05', '198X-05', 'XXXX', ' 1985', '198x', '2026-13', '1985/1990/1995'])(
    'rejects the structurally invalid value %j',
    (text) => {
      expect(EDTF_PATTERN.test(text)).toBe(false);
    },
  );
});

describe('parseEdtf robustness', () => {
  it.each(ODD_INPUTS)('never throws on $label and rejects it', ({ text }) => {
    expect(() => parseEdtf(text)).not.toThrow();
    expect(parseEdtf(text)).toMatchObject({ ok: false, reason: 'invalidFormat' });
  });
});
