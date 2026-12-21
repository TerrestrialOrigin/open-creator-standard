import type { IssuePathElement } from '../validation/issueCodes.js';

/** Keys that could alter an object's prototype when copied by careless consumers. Rejected everywhere. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

/** Deep enough for every record shape plus the extension depth limit; deeper data is checked by the schema. */
const MAX_SCAN_DEPTH = 64;

function ownKeyedChildren(value: object): [IssuePathElement, unknown][] {
  if (Array.isArray(value)) {
    return value.map((child: unknown, index): [IssuePathElement, unknown] => [index, child]);
  }
  return Object.entries(value);
}

function scan(value: unknown, path: readonly IssuePathElement[], visited: Set<object>): IssuePathElement[] | null {
  if (typeof value !== 'object' || value === null || visited.has(value) || path.length > MAX_SCAN_DEPTH) {
    return null;
  }
  visited.add(value);
  for (const [key, child] of ownKeyedChildren(value)) {
    const childPath = [...path, key];
    const found = typeof key === 'string' && FORBIDDEN_KEYS.has(key) ? childPath : scan(child, childPath, visited);
    if (found !== null) {
      return found;
    }
  }
  return null;
}

/**
 * Returns the path of the first own `__proto__`, `constructor` or `prototype` key anywhere in the input, or null.
 * `JSON.parse` creates such keys as ordinary properties; some validators silently drop them, so they are
 * rejected before validation. Shared objects and cycles are visited once.
 */
export function findForbiddenKey(input: unknown): IssuePathElement[] | null {
  return scan(input, [], new Set());
}
