import { describe, it, expect } from 'vitest';
import { isLuhnValid, luhnCheckDigit } from './luhn.js';

const ALL_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

describe('luhnCheckDigit', () => {
  it.each([
    ['7992739871', 3],
    ['0000427', 5],
    ['0000001', 8],
    ['9999999', 7],
    ['1234567', 4],
    ['411111111111111', 1],
    ['37828224631000', 5],
    ['601111111111111', 7],
    ['0', 0],
    ['1', 8],
    ['000000', 0],
  ])('returns the check digit of %s as %i', (payloadDigits, expectedCheckDigit) => {
    expect(luhnCheckDigit(payloadDigits)).toBe(expectedCheckDigit);
  });

  it('ignores leading zeros, so a zero-padded payload has the same check digit as the bare number', () => {
    expect(luhnCheckDigit('0000427')).toBe(luhnCheckDigit('427'));
  });

  it.each([
    ['empty', ''],
    ['a letter', '12a'],
    ['a leading space', ' 12'],
    ['an inner space', '1 2'],
    ['a trailing newline', '12\n'],
    ['a minus sign', '-1'],
    ['a decimal point', '1.5'],
    ['full-width digits', '\uFF11\uFF12'],
    ['Arabic-Indic digits', '\u0661\u0662'],
  ])('returns -1 for %s input', (_description, payloadDigits) => {
    expect(luhnCheckDigit(payloadDigits)).toBe(-1);
  });
});

describe('isLuhnValid', () => {
  it.each(['79927398713', '4111111111111111', '378282246310005', '6011111111111117', '00004275', '00', '18'])(
    'accepts %s',
    (digitsWithCheckDigit) => {
      expect(isLuhnValid(digitsWithCheckDigit)).toBe(true);
    },
  );

  it.each(ALL_DIGITS.filter((digit) => digit !== '3'))('rejects 7992739871 with the wrong check digit %s', (digit) => {
    expect(isLuhnValid(`7992739871${digit}`)).toBe(false);
  });

  it.each([
    ['empty', ''],
    ['a single digit, even a self-consistent 0', '0'],
    ['a trailing space read as the check digit', '0 '],
    ['a leading space', ' 00'],
    ['a letter as the check digit', '7992739871a'],
    ['hyphens between groups', '4111-1111-1111-1111'],
    ['full-width digits', '\uFF10\uFF10'],
  ])('rejects %s', (_description, digitsWithCheckDigit) => {
    expect(isLuhnValid(digitsWithCheckDigit)).toBe(false);
  });
});
