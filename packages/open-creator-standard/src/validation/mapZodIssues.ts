import type { z } from 'zod';
import { isIssueCode, type IssueCode, type IssuePathElement, type ValidationIssue } from './issueCodes.js';

type ZodIssue = z.core.$ZodIssue;

const SIZE_ORIGIN_CODES: Readonly<Record<string, { readonly tooBig: IssueCode; readonly tooSmall: IssueCode }>> = {
  string: { tooBig: 'tooLong', tooSmall: 'tooShort' },
  array: { tooBig: 'tooMany', tooSmall: 'tooShort' },
};

const NUMBER_SIZE_CODES = { tooBig: 'outOfRange', tooSmall: 'outOfRange' } as const;

function toPath(path: readonly PropertyKey[]): IssuePathElement[] {
  return path.map((element) => (typeof element === 'number' ? element : String(element)));
}

type Lookup = { readonly found: true; readonly value: unknown } | { readonly found: false };

/** Reads an own property without consulting the prototype chain. */
function ownValue(container: unknown, key: IssuePathElement): Lookup {
  if (typeof container !== 'object' || container === null || !Object.prototype.hasOwnProperty.call(container, key)) {
    return { found: false };
  }
  const value: unknown = Reflect.get(container, key);
  return { found: true, value };
}

/** True when the issue's path names a key that is absent (or undefined) in the input: a missing required field. */
function isMissingField(input: unknown, path: readonly IssuePathElement[]): boolean {
  let current: Lookup = { found: true, value: input };
  for (const element of path) {
    if (!current.found) {
      return false;
    }
    current = ownValue(current.value, element);
  }
  return !current.found || current.value === undefined;
}

function sizeCode(origin: string, direction: 'tooBig' | 'tooSmall'): IssueCode {
  return (SIZE_ORIGIN_CODES[origin] ?? NUMBER_SIZE_CODES)[direction];
}

function customCode(issue: z.core.$ZodIssueCustom): IssueCode {
  const declaredCode: unknown = issue.params?.ocsCode;
  return isIssueCode(declaredCode) ? declaredCode : 'invalidValue';
}

const REQUIRED_ISSUE_MESSAGE = 'This field is required.';

function mapUnknownKeys(issue: z.core.$ZodIssueUnrecognizedKeys, path: IssuePathElement[]): ValidationIssue[] {
  return issue.keys.map((key) => ({
    path: [...path, key],
    code: 'unknownField',
    message: `"${key}" is not a field of the standard here. Put additional data under "extensions" with your own namespace.`,
  }));
}

function mapOtherIssue(issue: ZodIssue, path: IssuePathElement[]): ValidationIssue {
  switch (issue.code) {
    case 'too_big':
      return { path, code: sizeCode(issue.origin, 'tooBig'), message: issue.message };
    case 'too_small':
      return { path, code: sizeCode(issue.origin, 'tooSmall'), message: issue.message };
    case 'invalid_format':
    case 'invalid_key':
      return { path, code: 'invalidFormat', message: issue.code === 'invalid_key' ? 'This key is not allowed here.' : issue.message };
    case 'custom':
      return { path, code: customCode(issue), message: issue.message };
    default:
      return { path, code: 'invalidValue', message: issue.message };
  }
}

/**
 * True when Zod complains about the value of a key that is absent. Zod reports an absent key as `invalid_type` for
 * most schemas but as `invalid_value` for enums and literals; both mean "required" here.
 */
function isAbsentValueIssue(issue: ZodIssue, input: unknown, path: readonly IssuePathElement[]): boolean {
  return (issue.code === 'invalid_type' || issue.code === 'invalid_value') && isMissingField(input, path);
}

/** Converts one Zod issue to the package's own issues. `input` is the value that was parsed. */
export function mapZodIssue(issue: ZodIssue, input: unknown): ValidationIssue[] {
  const path = toPath(issue.path);
  if (isAbsentValueIssue(issue, input, path)) {
    return [{ path, code: 'required', message: REQUIRED_ISSUE_MESSAGE }];
  }
  switch (issue.code) {
    case 'invalid_type':
      return [{ path, code: 'invalidType', message: issue.message }];
    case 'unrecognized_keys':
      return mapUnknownKeys(issue, path);
    default:
      return [mapOtherIssue(issue, path)];
  }
}

/** Converts every Zod issue to the package's own issues, preserving order. */
export function mapZodIssues(issues: readonly ZodIssue[], input: unknown): ValidationIssue[] {
  return issues.flatMap((issue) => mapZodIssue(issue, input));
}
