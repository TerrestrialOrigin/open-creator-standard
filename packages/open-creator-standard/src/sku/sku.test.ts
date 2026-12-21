import { describe, it, expect } from 'vitest';
import {
  CHECKOUT_SAFE_SKU_PATTERN,
  SKU_MAX_SERIAL,
  SKU_PREFIX_ALPHABET,
  SKU_PREFIX_MAX_LENGTH,
  SKU_PREFIX_MIN_LENGTH,
  SKU_SERIAL_DIGITS,
  formatSku,
  isCheckoutSafeSku,
  normalizeSkuInput,
} from './sku.js';
import type { SkuParts } from './sku.js';

const DIGIT_BLOCK_LENGTH = SKU_SERIAL_DIGITS + 1;
const ALL_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** Valid SKUs with varied digits, used for the typo and transposition tables. */
const VALID_SKUS = ['JS00004275', 'AB00000018', 'KMN12345674', 'PQR90817263', 'TV31415920', 'ZZZZ99999997'];

function replaceCharacterAt(text: string, index: number, replacement: string): string {
  return `${text.slice(0, index)}${replacement}${text.slice(index + 1)}`;
}

function swapAdjacentCharactersAt(text: string, index: number): string {
  return `${text.slice(0, index)}${text.charAt(index + 1)}${text.charAt(index)}${text.slice(index + 2)}`;
}

function digitBlockPositions(sku: string): number[] {
  const digitBlockStart = sku.length - DIGIT_BLOCK_LENGTH;
  return Array.from({ length: DIGIT_BLOCK_LENGTH }, (_unused, offset) => digitBlockStart + offset);
}

/** Splits a checkout-safe SKU back into the parts formatSku was given. */
function parseSkuParts(sku: string): SkuParts {
  const digitBlockStart = sku.length - DIGIT_BLOCK_LENGTH;
  return {
    prefix: sku.slice(0, digitBlockStart),
    serial: Number(sku.slice(digitBlockStart, digitBlockStart + SKU_SERIAL_DIGITS)),
  };
}

/** Serials 1–1,000, every 9,973rd serial, and the top 1,000 serials. */
function sampleSerials(): number[] {
  const serials = new Set<number>();
  for (let i = 1; i <= 1_000; i++) {
    serials.add(i);
    serials.add(SKU_MAX_SERIAL - i + 1);
  }
  for (let i = 9_973; i <= SKU_MAX_SERIAL; i += 9_973) {
    serials.add(i);
  }
  return [...serials];
}

/**
 * Luhn catches every adjacent transposition except 09 <-> 90: doubling 0 gives 0 and doubling 9 gives 18 -> 9, so both
 * orders add 9 to the sum. Swaps of equal digits change nothing. Both are left out; every other swap must be caught.
 */
const LUHN_UNDETECTABLE_PAIRS = new Set(['09', '90']);

function detectableAdjacentSwaps(sku: string): [string, string][] {
  const positions = digitBlockPositions(sku).slice(0, -1);
  const detectable = positions.filter((index) => {
    const digitsDiffer = sku.charAt(index) !== sku.charAt(index + 1);
    return digitsDiffer && !LUHN_UNDETECTABLE_PAIRS.has(sku.slice(index, index + 2));
  });
  return detectable.map((index) => [sku, swapAdjacentCharactersAt(sku, index)]);
}

describe('SKU constants', () => {
  it('uses 22 distinct uppercase Crockford letters with no I, L, O or U', () => {
    expect(new Set(SKU_PREFIX_ALPHABET).size).toBe(22);
    expect(SKU_PREFIX_ALPHABET).toMatch(/^[A-Z]+$/);
    expect(SKU_PREFIX_ALPHABET).not.toMatch(/[ILOU]/);
  });

  it('exposes the documented pattern without stateful flags', () => {
    expect(CHECKOUT_SAFE_SKU_PATTERN.source).toBe('^[ABCDEFGHJKMNPQRSTVWXYZ]{2,4}[0-9]{8}$');
    expect(CHECKOUT_SAFE_SKU_PATTERN.flags).toBe('');
    expect([SKU_PREFIX_MIN_LENGTH, SKU_PREFIX_MAX_LENGTH, SKU_SERIAL_DIGITS, SKU_MAX_SERIAL]).toEqual([2, 4, 7, 9_999_999]);
  });
});

describe('formatSku', () => {
  it.each([
    ['JS', 427, 'JS00004275'],
    ['AB', 1, 'AB00000018'],
    ['KMN', 1_234_567, 'KMN12345674'],
    ['ZZZZ', SKU_MAX_SERIAL, 'ZZZZ99999997'],
  ])('formats prefix %s with serial %i as %s', (prefix, serial, expectedSku) => {
    expect(formatSku({ prefix, serial })).toEqual({ ok: true, sku: expectedSku });
  });

  it.each(['ABCD', 'EFGH', 'JKMN', 'PQRS', 'TVWX', 'YZ'])('accepts the alphabet letters in prefix %s', (prefix) => {
    expect(formatSku({ prefix, serial: 427 })).toEqual({ ok: true, sku: `${prefix}00004275` });
  });

  it.each([
    ['IO', 'Prefix letters not allowed: I, O'],
    ['LU', 'Prefix letters not allowed: L, U'],
    ['IOI', 'Prefix letters not allowed: I, O'],
    ['js', 'Prefix letters not allowed: j, s'],
    ['Js', 'Prefix letters not allowed: s'],
    ['A1', 'Prefix letters not allowed: 1'],
    ['A-B', 'Prefix letters not allowed: -'],
    ['A B', 'Prefix letters not allowed: U+0020'],
    ['A\tB', 'Prefix letters not allowed: U+0009'],
    ['\u00C4B', 'Prefix letters not allowed: \u00C4'],
    ['', 'Prefix must be 2 to 4 letters long (got 0)'],
    ['A', 'Prefix must be 2 to 4 letters long (got 1)'],
    ['ABCDE', 'Prefix must be 2 to 4 letters long (got 5)'],
    ['ABCDEFGHJK', 'Prefix must be 2 to 4 letters long (got 10)'],
  ])('rejects prefix %j with "%s"', (prefix, expectedMessage) => {
    expect(formatSku({ prefix, serial: 427 })).toEqual({ ok: false, reason: 'invalidPrefix', message: expectedMessage });
  });

  it.each([0, -0, -1, 0.5, 1.5, 9_999_999.5, SKU_MAX_SERIAL + 1, Number.MAX_SAFE_INTEGER, 1e21, NaN, Infinity, -Infinity])(
    'rejects serial %d',
    (serial) => {
      const result = formatSku({ prefix: 'JS', serial });
      expect(result).toMatchObject({ ok: false, reason: 'invalidSerial' });
      expect(result.ok ? '' : result.message).toContain('Serial must be an integer from 1 to 9999999');
    },
  );

  it('names the rejected serial in the message', () => {
    expect(formatSku({ prefix: 'JS', serial: 0 })).toEqual({
      ok: false,
      reason: 'invalidSerial',
      message: 'Serial must be an integer from 1 to 9999999 (got 0)',
    });
  });

  it('reports the prefix first when both parts are invalid', () => {
    expect(formatSku({ prefix: 'IO', serial: 0 })).toMatchObject({ ok: false, reason: 'invalidPrefix' });
  });
});

describe('isCheckoutSafeSku', () => {
  it.each(VALID_SKUS)('accepts %s and it formats back from its own parts', (sku) => {
    expect(isCheckoutSafeSku(sku)).toBe(true);
    expect(formatSku(parseSkuParts(sku))).toEqual({ ok: true, sku });
  });

  it.each(['AB', 'JS', 'KMN', 'XYZ', 'ABCD', 'ZZZZ'])('accepts every SKU formatSku builds with prefix %s', (prefix) => {
    for (const serial of sampleSerials()) {
      const result = formatSku({ prefix, serial });
      expect(result.ok && isCheckoutSafeSku(result.sku), `${prefix} ${serial}`).toBe(true);
    }
  });

  it.each([
    ['a wrong check digit', 'JS00004274'],
    ['serial 0000000, even though its check digit 0 is correct', 'JS00000000'],
    ['a lowercase prefix', 'js00004275'],
    ['a mixed-case prefix', 'Js00004275'],
    ['disallowed prefix letters', 'IO00004275'],
    ['one disallowed prefix letter', 'JO00004275'],
    ['a one-letter prefix', 'J00004275'],
    ['a five-letter prefix', 'ABCDE00004275'],
    ['7 digits that are Luhn-valid on their own', 'JS0004275'],
    ['9 digits that are Luhn-valid on their own', 'JS000004275'],
    ['an inner space', 'JS 00004275'],
    ['hyphens', 'JS-0000-4275'],
    ['a leading space', ' JS00004275'],
    ['a trailing space', 'JS00004275 '],
    ['a trailing newline', 'JS00004275\n'],
    ['full-width digits', 'JS\uFF10\uFF10\uFF10\uFF10\uFF14\uFF12\uFF17\uFF15'],
    ['an empty string', ''],
    ['a prefix only', 'JS'],
    ['digits only', '00004275'],
    ['the digits before the prefix', '00004275JS'],
  ])('rejects %s: %j', (_description, value) => {
    expect(isCheckoutSafeSku(value)).toBe(false);
  });

  const singleDigitTypoCases = VALID_SKUS.flatMap((sku) => digitBlockPositions(sku).map((index) => [sku, index] as const));

  it.each(singleDigitTypoCases)('rejects %s with any other digit at position %i', (sku, index) => {
    const original = sku.charAt(index);
    for (const replacement of ALL_DIGITS.filter((digit) => digit !== original)) {
      const typo = replaceCharacterAt(sku, index, replacement);
      expect(isCheckoutSafeSku(typo), typo).toBe(false);
    }
  });

  it.each(VALID_SKUS.flatMap(detectableAdjacentSwaps))('rejects %s with two adjacent digits swapped: %s', (_sku, swapped) => {
    expect(isCheckoutSafeSku(swapped)).toBe(false);
  });
});

describe('normalizeSkuInput', () => {
  it.each([
    ['the spec example', ' js-oooo-4275 ', 'JS00004275'],
    ['an already normalized SKU', 'JS00004275', 'JS00004275'],
    ['spaces between groups', 'js 0000 4275', 'JS00004275'],
    ['tab, no-break space, thin space and CRLF', '\tJS\u00A00000\u20094275\r\n', 'JS00004275'],
    ['en and em dashes from smart punctuation', 'JS\u20130000\u20144275', 'JS00004275'],
    ['the letter O typed for zero', 'jsOOOO4275', 'JS00004275'],
    ['the letter i typed for one', 'kmn-i2345674', 'KMN12345674'],
    ['the letter L typed for one', 'KMN L2345674', 'KMN12345674'],
  ])('cleans up %s', (_description, raw, expected) => {
    const normalized = normalizeSkuInput(raw);
    expect(normalized).toBe(expected);
    expect(isCheckoutSafeSku(normalized)).toBe(true);
  });

  it.each([
    ['an empty string', '', ''],
    ['whitespace only', '  \t ', ''],
    ['a SKU from another system', 'ETSY-123-blue', 'ETSY123B1UE'],
    ['a word', 'hello', 'HE110'],
  ])('does not validate %s', (_description, raw, expected) => {
    expect(normalizeSkuInput(raw)).toBe(expected);
  });
});
