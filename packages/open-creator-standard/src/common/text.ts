import { z } from 'zod';
import { findDuplicateIndexes, reportIssue } from './refinement.js';

/** Maximum lengths, counted in Unicode code points (the way JSON Schema `maxLength` counts). */
export const TEXT_LIMITS = {
  /** Names, labels, short single-line values. */
  short: 200,
  /** Titles. */
  title: 500,
  /** Medium statements, display strings, inscription transcriptions. */
  statement: 1000,
  /** Descriptions, biographies, notes and other multi-line text. */
  long: 20000,
} as const;

/** Default maximum number of entries in a list of strings. */
export const DEFAULT_MAX_LIST_ITEMS = 50;

// eslint-disable-next-line no-control-regex -- rejecting control characters is the purpose of this pattern
const SINGLE_LINE_PATTERN = /^(?=.*\S)[^\u0000-\u001F\u007F\u2028\u2029]*$/;
// eslint-disable-next-line no-control-regex -- rejecting control characters and U+2028/U+2029 (tab, LF, CR allowed) is the purpose
const MULTI_LINE_PATTERN = /^(?=[\s\S]*\S)[^\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u2028\u2029]*$/;

const SINGLE_LINE_MESSAGE = 'Must be single-line plain text with at least one visible character and no control characters.';
const MULTI_LINE_MESSAGE = 'Must be plain text with at least one visible character; only tab, line feed and carriage return are allowed as control characters (no U+2028 or U+2029).';

/** True when the string has at most `maximum` Unicode code points. Stops reading after `maximum + 1`. */
export function hasAtMostCodePoints(value: string, maximum: number): boolean {
  // A string iterator yields one element per code point, so surrogate pairs count once.
  const codePoints = value[Symbol.iterator]();
  for (let count = 0; count <= maximum; count++) {
    if (codePoints.next().done === true) {
      return true;
    }
  }
  return false;
}

function textSchema(pattern: RegExp, patternMessage: string, maximum: number) {
  return z
    .string()
    .min(1, { error: 'Must not be empty.', abort: true })
    // The length check runs before the pattern and stops on failure, so no regular expression sees over-long input (T4).
    .refine((value) => hasAtMostCodePoints(value, maximum), {
      error: `Must be at most ${maximum} characters.`,
      params: { ocsCode: 'tooLong' },
      abort: true,
    })
    .regex(pattern, { error: patternMessage })
    .meta({ maxLength: maximum });
}

/** Single-line plain text: no control characters, not blank, at most `maximum` code points. */
export function singleLineText(maximum: number = TEXT_LIMITS.short) {
  return textSchema(SINGLE_LINE_PATTERN, SINGLE_LINE_MESSAGE, maximum);
}

/** Multi-line plain text: tab, LF and CR allowed, not blank, at most `maximum` code points. */
export function multiLineText(maximum: number = TEXT_LIMITS.long) {
  return textSchema(MULTI_LINE_PATTERN, MULTI_LINE_MESSAGE, maximum);
}

/** A list of single-line strings with no exact duplicates (`uniqueItems` in the JSON Schema). */
export function uniqueTextList(maximumItems: number = DEFAULT_MAX_LIST_ITEMS, maximumLength: number = TEXT_LIMITS.short) {
  return z
    .array(singleLineText(maximumLength))
    .min(1)
    .max(maximumItems)
    .superRefine((entries, context) => {
      for (const index of findDuplicateIndexes(entries, (entry) => entry)) {
        reportIssue(context, { code: 'duplicate', message: 'Each entry may appear only once.', path: [index] });
      }
    })
    .meta({ uniqueItems: true });
}
