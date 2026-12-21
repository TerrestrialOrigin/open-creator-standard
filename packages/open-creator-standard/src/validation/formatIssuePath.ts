import type { IssuePathElement } from './issueCodes.js';

const PLAIN_KEY_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

function formatElement(element: IssuePathElement, isFirst: boolean): string {
  if (typeof element === 'number') {
    return `[${element}]`;
  }
  if (PLAIN_KEY_PATTERN.test(element)) {
    return isFirst ? element : `.${element}`;
  }
  return `[${JSON.stringify(element)}]`;
}

/**
 * Renders an issue path for people: dotted keys with bracketed indexes, e.g. `dimensions.sets[0].height`.
 * Keys that are not plain identifiers (such as extension namespaces) are quoted: `extensions["org.example.app"]`.
 * The root path renders as an empty string.
 */
export function formatIssuePath(path: readonly IssuePathElement[]): string {
  return path.map((element, index) => formatElement(element, index === 0)).join('');
}
