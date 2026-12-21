import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildCreativeWork,
  buildCreator,
  expectInvalid,
  expectOnlyIssue,
  expectValid,
  jsonWithLeadingMember,
  parseJson,
} from '../testSupport/recordBuilders.js';
import { parseRecord } from './parseRecord.js';
import { DEFAULT_MAX_RECORD_BYTES, parseRecordJson } from './parseRecordJson.js';

/** The UTF-8 size of `text` in bytes, measured with the Web-platform encoder the source uses. */
function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('parseRecordJson: behaves like parseRecord on JSON text', () => {
  it('returns the record for valid JSON text', () => {
    const record = buildCreator();
    expect(expectValid(parseRecordJson(JSON.stringify(record)))).toEqual(record);
  });

  it('returns the same issues as parseRecord for an invalid record', () => {
    const text = JSON.stringify({ ...buildCreativeWork(), title: 5, colour: 'red' });
    const expected = expectInvalid(parseRecord(parseJson(text)));
    expect(expectInvalid(parseRecordJson(text))).toEqual(expected);
  });

  it('reports JSON that is not an object as invalidType at the root', () => {
    expectOnlyIssue(parseRecordJson('[1, 2]'), [], 'invalidType');
  });

  it('rejects an own __proto__ key written in the text', () => {
    const text = jsonWithLeadingMember(buildCreator(), '"__proto__":{"polluted":true}');
    expectOnlyIssue(parseRecordJson(text), ['__proto__'], 'invalidValue');
    expect(Reflect.get({}, 'polluted')).toBeUndefined();
  });
});

describe('parseRecordJson: input that is not text', () => {
  it.each([
    ['a number', 5],
    ['null', null],
    ['an object', buildCreator()],
    ['undefined', undefined],
  ])('returns one invalidType issue at the root for %s', (_label, input) => {
    expectOnlyIssue(parseRecordJson(input), [], 'invalidType');
  });
});

describe('parseRecordJson: malformed JSON', () => {
  it('returns one invalidJson issue for {"recordType":', () => {
    expectOnlyIssue(parseRecordJson('{"recordType":'), [], 'invalidJson');
  });

  it('does not echo the input in the invalidJson message', () => {
    const issues = expectInvalid(parseRecordJson('{"recordType":"secret-value-123",'));
    expect(issues[0]?.message).not.toContain('secret-value-123');
    expect(issues[0]?.message).not.toContain('recordType');
    expect(issues[0]?.message.trim()).not.toBe('');
  });

  it.each([
    ['empty text', ''],
    ['single quotes', "{'recordType':'creator'}"],
    ['a trailing comma', '{"recordType":"creator",}'],
    ['a bare word', 'undefined'],
  ])('returns one invalidJson issue for %s', (_label, text) => {
    expectOnlyIssue(parseRecordJson(text), [], 'invalidJson');
  });
});

describe('parseRecordJson: size limit', () => {
  it('refuses text over maxBytes with one tooLarge issue without calling JSON.parse', () => {
    const parseSpy = vi.spyOn(JSON, 'parse');
    const text = JSON.stringify(buildCreator());
    expectOnlyIssue(parseRecordJson(text, { maxBytes: text.length - 1 }), [], 'tooLarge');
    expect(parseSpy).not.toHaveBeenCalled();
  });

  it('calls JSON.parse for text within maxBytes (the spy above can observe it)', () => {
    const parseSpy = vi.spyOn(JSON, 'parse');
    const text = JSON.stringify(buildCreator());
    expectValid(parseRecordJson(text, { maxBytes: text.length }));
    expect(parseSpy).toHaveBeenCalledTimes(1);
  });

  it('accepts text of exactly maxBytes', () => {
    const text = JSON.stringify(buildCreator());
    expectValid(parseRecordJson(text, { maxBytes: text.length }));
  });

  it('counts two-byte characters at their UTF-8 size', () => {
    const text = JSON.stringify(buildCreator({ name: 'Renée Éluard' }));
    const utf8Bytes = utf8ByteLength(text);
    expect(utf8Bytes).toBe(text.length + 2);
    expectValid(parseRecordJson(text, { maxBytes: utf8Bytes }));
    expectOnlyIssue(parseRecordJson(text, { maxBytes: utf8Bytes - 1 }), [], 'tooLarge');
  });

  it('counts a four-byte emoji (two UTF-16 units) as four bytes', () => {
    const text = '"😀"';
    expect(utf8ByteLength(text)).toBe(6);
    expectOnlyIssue(parseRecordJson(text, { maxBytes: 5 }), [], 'tooLarge');
    expectOnlyIssue(parseRecordJson(text, { maxBytes: 6 }), [], 'invalidType');
  });

  it('counts three-byte characters (one UTF-16 unit each) as three bytes', () => {
    const text = '"€€€€"';
    expect(utf8ByteLength(text)).toBe(14);
    expectOnlyIssue(parseRecordJson(text, { maxBytes: 13 }), [], 'tooLarge');
    expectOnlyIssue(parseRecordJson(text, { maxBytes: 14 }), [], 'invalidType');
  });

  it('refuses multi-byte text over the limit without calling JSON.parse', () => {
    const parseSpy = vi.spyOn(JSON, 'parse');
    const text = JSON.stringify(buildCreator({ name: 'Renée Éluard' }));
    parseRecordJson(text, { maxBytes: utf8ByteLength(text) - 1 });
    expect(parseSpy).not.toHaveBeenCalled();
  });

  it('names the limit in the tooLarge message', () => {
    const issues = expectInvalid(parseRecordJson('"abcdef"', { maxBytes: 4 }));
    expect(issues[0]?.message).toContain('4 bytes');
  });

  it.each([
    ['zero', 0],
    ['a negative number', -1],
    ['a fraction', 1.5],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
  ])('throws a RangeError when maxBytes is %s', (_label, maxBytes) => {
    expect(() => parseRecordJson('{}', { maxBytes })).toThrow(RangeError);
  });
});

describe('parseRecordJson: default size limit', () => {
  it('is 1 MiB', () => {
    expect(DEFAULT_MAX_RECORD_BYTES).toBe(1024 * 1024);
  });

  it('accepts text of exactly 1 MiB when no limit is given', () => {
    const text = JSON.stringify(buildCreator()).padEnd(DEFAULT_MAX_RECORD_BYTES, ' ');
    expectValid(parseRecordJson(text));
  });

  it('refuses text one byte over 1 MiB when no limit is given', () => {
    const text = JSON.stringify(buildCreator()).padEnd(DEFAULT_MAX_RECORD_BYTES + 1, ' ');
    expectOnlyIssue(parseRecordJson(text), [], 'tooLarge');
    expectOnlyIssue(parseRecordJson(text, {}), [], 'tooLarge');
  });
});
