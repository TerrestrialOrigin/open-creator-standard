import { z } from 'zod';
import type { IssuePathElement } from '../validation/issueCodes.js';
import { FORBIDDEN_KEYS } from './forbiddenKeys.js';
import { reportIssue } from './refinement.js';

export const EXTENSION_LIMITS = {
  maxNamespaces: 20,
  maxDepth: 10,
  maxSerializedBytes: 32 * 1024,
  maxNodes: 10_000,
} as const;

/** Dotted lowercase namespace with at least two segments, e.g. `org.artdomestique.consignment`. */
export const EXTENSION_NAMESPACE_PATTERN = /^[a-z][a-z0-9-]{0,62}(?:\.[a-z][a-z0-9-]{0,62}){1,7}$/;

interface ValueProblem {
  readonly path: readonly IssuePathElement[];
  readonly code: 'invalidValue' | 'tooLarge';
  readonly message: string;
}

interface WalkState {
  nodes: number;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isJsonScalar(value: unknown): boolean {
  return value === null || typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value));
}

function childEntries(value: unknown): [IssuePathElement, unknown][] | null {
  if (Array.isArray(value)) {
    return value.map((child, index): [IssuePathElement, unknown] => [index, child]);
  }
  return isPlainObject(value) ? Object.entries(value) : null;
}

function checkChildKey(key: IssuePathElement, path: readonly IssuePathElement[]): ValueProblem | null {
  if (typeof key === 'string' && FORBIDDEN_KEYS.has(key)) {
    return { path: [...path, key], code: 'invalidValue', message: `The key "${key}" is not allowed.` };
  }
  return null;
}

function walkValue(value: unknown, path: readonly IssuePathElement[], state: WalkState): ValueProblem | null {
  state.nodes += 1;
  if (state.nodes > EXTENSION_LIMITS.maxNodes) {
    return { path, code: 'tooLarge', message: `An extension value may contain at most ${EXTENSION_LIMITS.maxNodes} values.` };
  }
  if (path.length > EXTENSION_LIMITS.maxDepth) {
    return { path, code: 'tooLarge', message: `An extension value may be nested at most ${EXTENSION_LIMITS.maxDepth} levels deep.` };
  }
  if (isJsonScalar(value)) {
    return null;
  }
  const children = childEntries(value);
  if (children === null) {
    return { path, code: 'invalidValue', message: 'Extension values must be JSON: objects, arrays, strings, finite numbers, booleans or null.' };
  }
  for (const [key, child] of children) {
    const problem = checkChildKey(key, path) ?? walkValue(child, [...path, key], state);
    if (problem !== null) {
      return problem;
    }
  }
  return null;
}

/** Checks one extension value: JSON-only, bounded depth, node count and size, no prototype keys. */
export function findExtensionValueProblem(value: unknown): ValueProblem | null {
  const structureProblem = walkValue(value, [], { nodes: 0 });
  if (structureProblem !== null) {
    return structureProblem;
  }
  const serializedBytes = new TextEncoder().encode(JSON.stringify(value)).length;
  if (serializedBytes > EXTENSION_LIMITS.maxSerializedBytes) {
    return { path: [], code: 'tooLarge', message: `An extension value may be at most ${EXTENSION_LIMITS.maxSerializedBytes} bytes as JSON.` };
  }
  return null;
}

function checkExtensions(extensions: Record<string, unknown>, context: z.RefinementCtx): void {
  const namespaces = Object.keys(extensions);
  if (namespaces.length > EXTENSION_LIMITS.maxNamespaces) {
    reportIssue(context, { code: 'tooMany', message: `At most ${EXTENSION_LIMITS.maxNamespaces} extension namespaces are allowed.` });
  }
  for (const namespace of namespaces) {
    const problem = findExtensionValueProblem(extensions[namespace]);
    if (problem !== null) {
      reportIssue(context, { code: problem.code, message: problem.message, path: [namespace, ...problem.path] });
    }
  }
}

/** Additional data outside the standard, grouped by a dotted namespace the author controls. */
export const extensionsSchema = z
  .record(
    z.string().regex(EXTENSION_NAMESPACE_PATTERN, {
      error: 'Extension namespaces must be dotted lowercase names with at least two parts, e.g. org.example.gallery.',
    }),
    z.unknown(),
  )
  .superRefine(checkExtensions)
  .meta({ id: 'Extensions', description: 'Namespaced additional data outside the standard.', maxProperties: EXTENSION_LIMITS.maxNamespaces });
