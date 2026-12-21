import { describe, expect, it } from 'vitest';
import { parseJson } from '../testSupport/recordBuilders.js';
import { findForbiddenKey, FORBIDDEN_KEYS } from './forbiddenKeys.js';

describe('findForbiddenKey', () => {
  it('names exactly __proto__, constructor and prototype as forbidden', () => {
    expect([...FORBIDDEN_KEYS].sort()).toEqual(['__proto__', 'constructor', 'prototype']);
  });

  it.each([
    ['a string', 'text'],
    ['a number', 42],
    ['null', null],
    ['undefined', undefined],
    ['an empty object', {}],
    ['an empty array', []],
    ['a nested clean object', { title: 'Untitled', creators: [{ name: 'Jane Smith' }], extensions: { 'org.example.app': { ok: true } } }],
  ])('returns null for %s', (_name, input) => {
    expect(findForbiddenKey(input)).toBeNull();
  });

  it('finds an own __proto__ key created by JSON.parse at the root', () => {
    expect(findForbiddenKey(parseJson('{"__proto__":{"x":1}}'))).toEqual(['__proto__']);
  });

  it.each(['constructor', 'prototype'])('finds an own %s key at the root', (key) => {
    expect(findForbiddenKey(parseJson(`{"title":"Untitled","${key}":1}`))).toEqual([key]);
  });

  it('returns the full path of a key nested in objects and arrays', () => {
    const input = parseJson('{"a":{"b":[{"c":1},{"__proto__":2}]}}');
    expect(findForbiddenKey(input)).toEqual(['a', 'b', 1, '__proto__']);
  });

  it('finds a forbidden key inside an array at the root', () => {
    expect(findForbiddenKey([1, parseJson('{"prototype":0}')])).toEqual([1, 'prototype']);
  });

  it('returns the first forbidden key in key order', () => {
    const input = parseJson('{"first":{"constructor":1},"second":{"__proto__":1}}');
    expect(findForbiddenKey(input)).toEqual(['first', 'constructor']);
  });

  it('ignores inherited keys: every plain object inherits constructor, and that is not an own key', () => {
    expect(findForbiddenKey({ value: new Date(0) })).toBeNull();
    expect(findForbiddenKey(Object.create({ constructor: 1 }))).toBeNull();
  });

  it('ignores keys that only resemble forbidden keys', () => {
    expect(findForbiddenKey({ __proto: 1, Constructor: 1, prototypes: 1, constructorName: 'x', ' __proto__': 1 })).toBeNull();
  });

  it('does not treat forbidden words in values as keys', () => {
    expect(findForbiddenKey({ note: '__proto__', tags: ['constructor', 'prototype'] })).toBeNull();
  });

  it('terminates on a cycle', () => {
    const cyclic: Record<string, unknown> = { name: 'loop' };
    cyclic.self = cyclic;
    expect(findForbiddenKey(cyclic)).toBeNull();
  });

  it('still finds a forbidden key reachable beside a cycle', () => {
    const cyclic: Record<string, unknown> = { name: 'loop' };
    cyclic.self = cyclic;
    cyclic.child = parseJson('{"constructor":1}');
    expect(findForbiddenKey(cyclic)).toEqual(['child', 'constructor']);
  });

  it('reports a forbidden key inside a shared object at its first path', () => {
    const shared = parseJson('{"__proto__":1}');
    expect(findForbiddenKey({ first: shared, second: shared })).toEqual(['first', '__proto__']);
  });

  it('visits a shared object once, so heavy sharing does not cause exponential work', () => {
    // Two references to the same child per level: 2^50 paths without deduplication, 50 objects with it.
    let value: unknown = { leaf: true };
    for (let i = 0; i < 50; i++) {
      value = { left: value, right: value };
    }
    expect(findForbiddenKey(value)).toBeNull();
  });

  it('does not overflow the stack on very deep input', () => {
    let value: unknown = 'leaf';
    for (let i = 0; i < 100_000; i++) {
      value = [value];
    }
    expect(() => findForbiddenKey(value)).not.toThrow();
  });
});
