/** Stable issue codes. They are part of the public API: apps may branch on them. */
export const ISSUE_CODES = [
  'required',
  'unknownField',
  'invalidType',
  'invalidFormat',
  'invalidValue',
  'tooLong',
  'tooShort',
  'tooMany',
  'outOfRange',
  'duplicate',
  'inconsistent',
  'unsupportedSpecVersion',
  'unknownRecordType',
  'invalidJson',
  'tooLarge',
] as const;
export type IssueCode = (typeof ISSUE_CODES)[number];

/** One element of an issue path: an object key or an array index. */
export type IssuePathElement = string | number;

/** One problem found in a record. */
export interface ValidationIssue {
  /** Where the problem is, from the record root, e.g. `['dimensions', 'sets', 0, 'height']`. Empty for the root. */
  readonly path: readonly IssuePathElement[];
  readonly code: IssueCode;
  /** A human-readable English explanation. */
  readonly message: string;
}

/** The outcome of parsing untrusted input. Parsing never throws for bad input. */
export type ValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly issues: readonly ValidationIssue[] };

/** Type guard for the issue-code vocabulary. */
export function isIssueCode(value: unknown): value is IssueCode {
  return typeof value === 'string' && (ISSUE_CODES as readonly string[]).includes(value);
}
