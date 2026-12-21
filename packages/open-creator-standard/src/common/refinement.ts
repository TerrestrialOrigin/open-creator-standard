import type { z } from 'zod';
import type { IssueCode, IssuePathElement } from '../validation/issueCodes.js';

/** A problem found by a cross-field rule, before it is attached to a refinement context. */
export interface RefinementIssue {
  readonly code: IssueCode;
  readonly message: string;
  /** Path relative to the value being refined. */
  readonly path?: readonly IssuePathElement[];
}

/**
 * Reports a problem from a cross-field rule with one of the package's own issue codes.
 * The code travels in `params.ocsCode` and is read back by the issue mapper.
 */
export function reportIssue(context: z.RefinementCtx, issue: RefinementIssue): void {
  context.addIssue({
    code: 'custom',
    message: issue.message,
    path: [...(issue.path ?? [])],
    params: { ocsCode: issue.code },
  });
}

/** Returns the indexes of entries whose key was already seen earlier in the list. */
export function findDuplicateIndexes<T>(entries: readonly T[], keyOf: (entry: T) => string): number[] {
  const seenKeys = new Set<string>();
  const duplicateIndexes: number[] = [];
  entries.forEach((entry, index) => {
    const key = keyOf(entry);
    if (seenKeys.has(key)) {
      duplicateIndexes.push(index);
    }
    seenKeys.add(key);
  });
  return duplicateIndexes;
}

/**
 * Builds a rule that rejects an object with none of the given keys set. Pair it with `minProperties: 1` (or an
 * `anyOf` of `required`) in the schema's metadata so the generated JSON Schema enforces the same rule.
 */
export function requireAnyKey<Key extends string>(keys: readonly Key[], message: string) {
  return (value: Partial<Record<Key, unknown>>, context: z.RefinementCtx): void => {
    if (keys.every((key) => value[key] === undefined)) {
      reportIssue(context, { code: 'required', message });
    }
  };
}

/**
 * JSON Schema metadata for "at least one of these keys is present". Each branch names its key under `properties`
 * as well, which strict validators (Ajv `strictRequired`) expect next to `required`.
 */
export function anyKeyRequiredJsonSchema(keys: readonly string[]): { anyOf: Record<string, unknown>[] } {
  return { anyOf: keys.map((key) => ({ required: [key], properties: { [key]: true } })) };
}
