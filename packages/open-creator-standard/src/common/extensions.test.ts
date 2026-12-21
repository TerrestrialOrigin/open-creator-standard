import { describe, expect, it } from 'vitest';
import { buildOneOfEach, expectOnlyIssue, expectValid, parseJson, parseWithField, withField } from '../testSupport/recordBuilders.js';
import type { ValidationResult } from '../validation/issueCodes.js';
import { parseRecord } from '../validation/parseRecord.js';
import { extensionsSchema, findExtensionValueProblem } from './extensions.js';

const NAMESPACE = 'org.artdomestique.consignment';

function parseExtensions(extensions: unknown): ValidationResult<unknown> {
  return parseWithField('listing', 'extensions', extensions);
}

function parseExtensionValue(value: unknown): ValidationResult<unknown> {
  return parseExtensions({ [NAMESPACE]: value });
}

/** An object nested `depth` levels deep whose innermost value (at path length `depth`) is a string. */
function nestedValue(depth: number): unknown {
  let value: unknown = 'leaf';
  for (let i = 0; i < depth; i++) {
    value = { level: value };
  }
  return value;
}

describe('extension namespaces', () => {
  it('accepts a gallery extension on a listing', () => {
    expectValid(parseExtensions({ 'org.artdomestique.consignment': { commissionPercent: 40 } }));
  });

  it('rejects the bare namespace consignment with invalidFormat at that key', () => {
    expectOnlyIssue(parseExtensions({ consignment: { commissionPercent: 40 } }), ['extensions', 'consignment'], 'invalidFormat');
  });

  it.each(['com.example', 'a.b', 'org.example-gallery.v2', 'a.b.c.d.e.f.g.h', `org.${'s'.repeat(63)}`])('accepts the namespace %s', (namespace) => {
    expectValid(parseExtensions({ [namespace]: true }));
  });

  it.each([
    ['uppercase letters', 'Org.Example'],
    ['an empty segment', 'org..example'],
    ['a leading dot', '.org.example'],
    ['a trailing dot', 'org.example.'],
    ['a segment starting with a digit', 'org.1example'],
    ['a segment starting with a hyphen', 'org.-example'],
    ['an underscore', 'org.example_gallery'],
    ['a space', 'org.example gallery'],
    ['nine segments', 'a.b.c.d.e.f.g.h.i'],
    ['a 64-character segment', `org.${'s'.repeat(64)}`],
  ])('rejects a namespace with %s with invalidFormat', (_name, namespace) => {
    expectOnlyIssue(parseExtensions({ [namespace]: true }), ['extensions', namespace], 'invalidFormat');
  });

  it('accepts 20 namespaces and rejects 21 with tooMany at extensions', () => {
    const namespaces = Array.from({ length: 21 }, (_unused, index) => [`org.example.ns${index}`, index]);
    expectValid(parseExtensions(Object.fromEntries(namespaces.slice(0, 20))));
    expectOnlyIssue(parseExtensions(Object.fromEntries(namespaces)), ['extensions'], 'tooMany');
  });

  it('rejects an array in place of the extensions object with invalidType', () => {
    expectOnlyIssue(parseExtensions([{ [NAMESPACE]: 1 }]), ['extensions'], 'invalidType');
  });

  it('allows extensions on every record type', () => {
    for (const record of Object.values(buildOneOfEach())) {
      expectValid(parseRecord(withField(record, 'extensions', { 'org.example.app': { importedFrom: 'spreadsheet' } })));
    }
  });
});

describe('extension values', () => {
  it.each([
    ['a string', 'consigned'],
    ['a number', 40],
    ['a boolean', true],
    ['null', null],
    ['an array', [1, 'two', { three: 3 }]],
    ['a nested object', { terms: { commissionPercent: 40, until: '2027-06-30' } }],
  ])('accepts %s', (_name, value) => {
    expectValid(parseExtensionValue(value));
  });

  it('accepts an object without a prototype', () => {
    const value: Record<string, unknown> = { commissionPercent: 40 };
    Object.setPrototypeOf(value, null);
    expect(Object.getPrototypeOf(value)).toBeNull();
    expectValid(parseExtensionValue(value));
  });

  it.each([
    ['undefined', undefined],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['a bigint', 10n],
    ['a function', () => 40],
    ['a Date', new Date('2026-12-19T00:00:00Z')],
    ['a Map', new Map([['commissionPercent', 40]])],
    ['a URL object', new URL('https://example.org/')],
  ])('rejects %s nested in a value with invalidValue at its path', (_name, value) => {
    expectOnlyIssue(parseExtensionValue({ terms: value }), ['extensions', NAMESPACE, 'terms'], 'invalidValue');
  });

  it('accepts nesting 10 levels deep and rejects 11 levels with tooLarge', () => {
    expectValid(parseExtensionValue(nestedValue(10)));
    const elevenLevels: string[] = Array.from({ length: 11 }, () => 'level');
    expectOnlyIssue(parseExtensionValue(nestedValue(11)), ['extensions', NAMESPACE, ...elevenLevels], 'tooLarge');
  });

  it('counts arrays as nesting levels', () => {
    let value: unknown = 0;
    for (let i = 0; i < 11; i++) {
      value = [value];
    }
    const result = parseExtensionValue(value);
    expectOnlyIssue(result, ['extensions', NAMESPACE, ...Array.from({ length: 11 }, () => 0)], 'tooLarge');
  });

  it('accepts 10,000 values and rejects 10,001 with tooLarge at the first value over the limit', () => {
    // The array itself is one value, so 9,999 entries make 10,000 values.
    expectValid(parseExtensionValue(Array.from({ length: 9_999 }, () => 0)));
    expectOnlyIssue(parseExtensionValue(Array.from({ length: 10_000 }, () => 0)), ['extensions', NAMESPACE, 9_999], 'tooLarge');
  });

  it('accepts 32 KiB of serialized JSON and rejects one byte more with tooLarge', () => {
    // A string serializes with two quote characters.
    expectValid(parseExtensionValue('x'.repeat(32 * 1024 - 2)));
    expectOnlyIssue(parseExtensionValue('x'.repeat(32 * 1024 - 1)), ['extensions', NAMESPACE], 'tooLarge');
  });

  it('measures size in UTF-8 bytes, not characters', () => {
    // "é" is two bytes in UTF-8, so 16,384 of them plus quotes exceed 32 KiB although the string has 16,384 characters.
    expectValid(parseExtensionValue('é'.repeat(16_383)));
    expectOnlyIssue(parseExtensionValue('é'.repeat(16_384)), ['extensions', NAMESPACE], 'tooLarge');
  });

  it('rejects a cyclic value with tooLarge instead of throwing or hanging', () => {
    const cyclic: Record<string, unknown> = { name: 'loop' };
    cyclic.self = cyclic;
    const result = parseExtensionValue(cyclic);
    expect(result.ok).toBe(false);
    expect(findExtensionValueProblem(cyclic)?.code).toBe('tooLarge');
  });

  it('rejects a value that multiplies through shared objects with tooLarge', () => {
    // Three references to the same child per level: 3^11 paths, though only 11 distinct objects.
    let value: unknown = 'leaf';
    for (let i = 0; i < 10; i++) {
      value = { first: value, second: value, third: value };
    }
    expect(findExtensionValueProblem(value)?.code).toBe('tooLarge');
  });
});

describe('forbidden keys in extension values', () => {
  it('rejects a __proto__ key in an extension value with invalidValue', () => {
    const extensions = parseJson(`{"${NAMESPACE}":{"__proto__":{"isAdmin":true}}}`);
    expectOnlyIssue(parseExtensions(extensions), ['extensions', NAMESPACE, '__proto__'], 'invalidValue');
  });

  it.each(['constructor', 'prototype'])('rejects a %s key nested inside an array with invalidValue', (key) => {
    const value = parseJson(`{"rows":[{"ok":1},{"${key}":{"x":1}}]}`);
    expectOnlyIssue(parseExtensionValue(value), ['extensions', NAMESPACE, 'rows', 1, key], 'invalidValue');
  });

  it('the extension rule itself rejects forbidden keys, independently of the record-level scan', () => {
    const value = parseJson('{"terms":[{"__proto__":{"x":1}}]}');
    expect(extensionsSchema.safeParse({ [NAMESPACE]: value }).success).toBe(false);
    expect(findExtensionValueProblem(value)).toEqual(expect.objectContaining({ path: ['terms', 0, '__proto__'], code: 'invalidValue' }));
  });

  it('finds no problem in a clean value', () => {
    expect(findExtensionValueProblem({ terms: [{ commissionPercent: 40 }], constructorName: 'ok' })).toBeNull();
  });
});
