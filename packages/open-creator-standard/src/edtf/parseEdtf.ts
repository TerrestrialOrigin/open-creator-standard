/**
 * The Open Creator Standard's EDTF subset (design D4): Level 0 dates and intervals, plus the Level 1 qualifiers
 * `?` `~` `%`, unspecified rightmost digits `X`, and open (`..`) or unknown (empty) interval ends.
 * Pure and browser-compatible; `parseEdtf` never throws.
 */

/** Qualifier on a whole date: `?` uncertain, `~` approximate, `%` both. */
export type EdtfQualifier = 'uncertain' | 'approximate' | 'uncertainApproximate';

/** Finest component written in a date. An `X` component keeps its unit, so `1985-XX` has month precision. */
export type EdtfPrecision = 'year' | 'month' | 'day';

/** One parsed date from the subset. */
export interface EdtfDate {
  /** The date part exactly as written, including any qualifier. */
  readonly text: string;
  /** `year` for YYYY / YYYX / YYXX; `month` for YYYY-MM / YYYY-XX; `day` for YYYY-MM-DD / YYYY-MM-XX / YYYY-XX-XX. */
  readonly precision: EdtfPrecision;
  /** `?` uncertain, `~` approximate, `%` uncertainApproximate, or null when unqualified. */
  readonly qualifier: EdtfQualifier | null;
  /** True when any `X` appears. */
  readonly hasUnspecifiedDigits: boolean;
  /** First calendar day covered, `YYYY-MM-DD`; qualifiers are ignored. */
  readonly earliest: string;
  /** Last calendar day covered, `YYYY-MM-DD`; qualifiers are ignored. */
  readonly latest: string;
}

/** One side of an interval: a date, an open end (`..`) or an unknown end (empty). */
export type EdtfEndpoint =
  | { readonly kind: 'date'; readonly date: EdtfDate }
  | { readonly kind: 'open' }
  | { readonly kind: 'unknown' };

/** A parsed EDTF value: a single date or a `start/end` interval. */
export type EdtfValue =
  | { readonly kind: 'date'; readonly date: EdtfDate }
  | { readonly kind: 'interval'; readonly start: EdtfEndpoint; readonly end: EdtfEndpoint };

/** Why a string was rejected: `invalidFormat` (outside the subset or not a real date) or `inconsistent` (reversed interval). */
export interface EdtfParseFailure {
  readonly ok: false;
  readonly reason: 'invalidFormat' | 'inconsistent';
  readonly message: string;
}

/** Result of `parseEdtf`. */
export type EdtfParseResult = { readonly ok: true; readonly value: EdtfValue } | EdtfParseFailure;

/** Longest accepted EDTF string; longer input is rejected before any regular expression runs. */
export const EDTF_MAX_LENGTH = 25;

const UNSPECIFIED_PAIR = 'XX';
const OPEN_END = '..';
const INTERVAL_SEPARATOR = '/';

// Every quantifier below is bounded, so the patterns match bounded-length strings and run in linear time.
// `[0-9]` rather than `\d` keeps the pattern ASCII-only in engines where `\d` matches other scripts' digits.
const UNSPECIFIED_YEAR_SOURCE = '[0-9]{2}(?:[0-9]X|XX)';
const MONTH_SOURCE = '(?:0[1-9]|1[0-2])';
const DAY_SOURCE = '(?:0[1-9]|[12][0-9]|3[01])';
const MONTH_AND_DAY_SOURCE = `-(?:${MONTH_SOURCE}(?:-(?:${DAY_SOURCE}|XX))?|XX(?:-XX)?)`;
const SPECIFIED_YEAR_DATE_SOURCE = `[0-9]{4}(?:${MONTH_AND_DAY_SOURCE})?`;
const DATE_SOURCE = `(?:${UNSPECIFIED_YEAR_SOURCE}|${SPECIFIED_YEAR_DATE_SOURCE})[?~%]?`;
const OPEN_END_SOURCE = '\\.\\.';
const VALUE_SOURCE = `(?:${DATE_SOURCE}(?:/(?:${DATE_SOURCE}|${OPEN_END_SOURCE})?)?|(?:${OPEN_END_SOURCE})?/${DATE_SOURCE})`;

/**
 * Structural pattern, looser than parseEdtf (no calendar checks, no interval order); used in the generated JSON Schema.
 * Must accept every string parseEdtf accepts. It has no flags, so its `source` is a portable JSON Schema `pattern`.
 */
export const EDTF_PATTERN = new RegExp(`^${VALUE_SOURCE}$`);

/** One date, structurally: the parser adds only the calendar check and the bounds. */
const DATE_PATTERN = new RegExp(`^${DATE_SOURCE}$`);

const QUALIFIER_BY_SYMBOL: ReadonlyMap<string, EdtfQualifier> = new Map([
  ['?', 'uncertain'],
  ['~', 'approximate'],
  ['%', 'uncertainApproximate'],
]);

const DAYS_IN_MONTH: readonly number[] = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const FORMAT_HINT =
  'Use YYYY, YYYY-MM or YYYY-MM-DD with an optional final ?, ~ or %; X for unspecified rightmost digits ' +
  '(198X, 19XX, 1985-XX, 1985-05-XX, 1985-XX-XX); or start/end, where an end may be .. (open) or empty (unknown).';

const MESSAGES = {
  empty: `An EDTF date must not be empty. ${FORMAT_HINT}`,
  tooLong: `An EDTF date must be at most ${EDTF_MAX_LENGTH} characters.`,
  notSupported: `Not a supported EDTF date. ${FORMAT_HINT}`,
  notCalendarDay: 'Not a real calendar date.',
  tooManySeparators: 'An EDTF interval contains exactly one "/".',
  noDateInInterval: 'At least one side of an EDTF interval must be a date.',
  reversedInterval: 'An EDTF interval must not start after it ends.',
};

interface DateParts {
  readonly year: string;
  readonly month: string | null;
  readonly day: string | null;
  readonly qualifier: EdtfQualifier | null;
}

interface CalendarSpan {
  readonly earliest: string;
  readonly latest: string;
}

type DateResult = { readonly ok: true; readonly date: EdtfDate } | EdtfParseFailure;
type EndpointResult = { readonly ok: true; readonly endpoint: EdtfEndpoint } | EdtfParseFailure;

/** Parses a string in the standard's EDTF subset. Never throws. */
export function parseEdtf(text: string): EdtfParseResult {
  const lengthFailure = checkLength(text);
  if (lengthFailure !== null) return lengthFailure;
  const [startText = '', endText, ...extraSides] = text.split(INTERVAL_SEPARATOR);
  if (extraSides.length > 0) return failure('invalidFormat', MESSAGES.tooManySeparators);
  if (endText === undefined) return toDateValue(parseDate(startText));
  return parseInterval(startText, endText);
}

/** Earliest/latest calendar day of a parsed value; null for an open or unknown interval end. */
export function edtfBounds(value: EdtfValue): { readonly earliest: string | null; readonly latest: string | null } {
  if (value.kind === 'date') return { earliest: value.date.earliest, latest: value.date.latest };
  return {
    earliest: endpointDate(value.start)?.earliest ?? null,
    latest: endpointDate(value.end)?.latest ?? null,
  };
}

function checkLength(text: string): EdtfParseFailure | null {
  if (text.length === 0) return failure('invalidFormat', MESSAGES.empty);
  if (text.length > EDTF_MAX_LENGTH) return failure('invalidFormat', MESSAGES.tooLong);
  return null;
}

function failure(reason: EdtfParseFailure['reason'], message: string): EdtfParseFailure {
  return { ok: false, reason, message };
}

function toDateValue(result: DateResult): EdtfParseResult {
  return result.ok ? { ok: true, value: { kind: 'date', date: result.date } } : result;
}

function parseInterval(startText: string, endText: string): EdtfParseResult {
  const start = parseEndpoint(startText);
  if (!start.ok) return start;
  const end = parseEndpoint(endText);
  if (!end.ok) return end;
  return checkInterval(start.endpoint, end.endpoint);
}

function parseEndpoint(text: string): EndpointResult {
  if (text === '') return { ok: true, endpoint: { kind: 'unknown' } };
  if (text === OPEN_END) return { ok: true, endpoint: { kind: 'open' } };
  const parsed = parseDate(text);
  return parsed.ok ? { ok: true, endpoint: { kind: 'date', date: parsed.date } } : parsed;
}

function checkInterval(start: EdtfEndpoint, end: EdtfEndpoint): EdtfParseResult {
  if (start.kind !== 'date' && end.kind !== 'date') return failure('invalidFormat', MESSAGES.noDateInInterval);
  if (start.kind === 'date' && end.kind === 'date' && start.date.earliest > end.date.latest) {
    return failure('inconsistent', MESSAGES.reversedInterval);
  }
  return { ok: true, value: { kind: 'interval', start, end } };
}

function endpointDate(endpoint: EdtfEndpoint): EdtfDate | null {
  return endpoint.kind === 'date' ? endpoint.date : null;
}

function parseDate(text: string): DateResult {
  if (!DATE_PATTERN.test(text)) return failure('invalidFormat', MESSAGES.notSupported);
  const parts = splitDate(text);
  if (!isRealCalendarDay(parts)) return failure('invalidFormat', MESSAGES.notCalendarDay);
  return { ok: true, date: buildDate(text, parts) };
}

/** Splits a string that already matched DATE_PATTERN into its components. */
function splitDate(text: string): DateParts {
  const qualifier = QUALIFIER_BY_SYMBOL.get(text.slice(-1)) ?? null;
  const body = qualifier === null ? text : text.slice(0, -1);
  const [year = '', month = null, day = null] = body.split('-');
  return { year, month, day, qualifier };
}

/** DATE_PATTERN guarantees that a digit day comes with a digit month and year, and limits months to 01-12 and days to 01-31. */
function isRealCalendarDay(parts: DateParts): boolean {
  if (parts.month === null || parts.day === null || parts.day === UNSPECIFIED_PAIR) return true;
  return Number(parts.day) <= daysInMonth(Number(parts.year), Number(parts.month));
}

function buildDate(text: string, parts: DateParts): EdtfDate {
  const span = coveredSpan(parts);
  return {
    text,
    precision: precisionOf(parts),
    qualifier: parts.qualifier,
    hasUnspecifiedDigits: text.includes('X'),
    earliest: span.earliest,
    latest: span.latest,
  };
}

function precisionOf(parts: DateParts): EdtfPrecision {
  if (parts.day !== null) return 'day';
  return parts.month === null ? 'year' : 'month';
}

function coveredSpan(parts: DateParts): CalendarSpan {
  if (parts.year.includes('X')) return unspecifiedYearSpan(parts.year);
  if (parts.month === null || parts.month === UNSPECIFIED_PAIR) return yearSpan(parts.year);
  if (parts.day === null || parts.day === UNSPECIFIED_PAIR) return monthSpan(parts.year, parts.month);
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  return { earliest: day, latest: day };
}

function unspecifiedYearSpan(year: string): CalendarSpan {
  return { earliest: `${year.replaceAll('X', '0')}-01-01`, latest: `${year.replaceAll('X', '9')}-12-31` };
}

function yearSpan(year: string): CalendarSpan {
  return { earliest: `${year}-01-01`, latest: `${year}-12-31` };
}

function monthSpan(year: string, month: string): CalendarSpan {
  const lastDay = String(daysInMonth(Number(year), Number(month))).padStart(2, '0');
  return { earliest: `${year}-${month}-01`, latest: `${year}-${month}-${lastDay}` };
}

function daysInMonth(year: number, month: number): number {
  if (month === 2 && isLeapYear(year)) return 29;
  return DAYS_IN_MONTH[month - 1] ?? 0;
}

/** Proleptic Gregorian rule, so year 0000 is a leap year. */
function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}
