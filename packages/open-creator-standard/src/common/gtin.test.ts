import { describe, it, expect } from 'vitest';
import { isValidGtin } from './gtin.js';

describe('isValidGtin', () => {
  it.each([
    ['GTIN-8', '96385074'],
    ['GTIN-12 (UPC-A)', '036000291452'],
    ['GTIN-12 (UPC-A)', '012345678905'],
    ['GTIN-13 (EAN)', '4006381333931'],
    ['GTIN-14', '14006381333938'],
    ['GTIN-14', '10012345678902'],
    ['GTIN-14 with a zero indicator', '00012345600012'],
  ])('accepts the %s %s', (_kind, value) => {
    expect(isValidGtin(value)).toBe(true);
  });

  it.each([
    ['GTIN-8', '96385075'],
    ['GTIN-12 (UPC-A)', '036000291453'],
    ['GTIN-13 (EAN)', '4006381333932'],
    ['GTIN-14', '14006381333937'],
  ])('rejects the %s %s with a wrong check digit', (_kind, value) => {
    expect(isValidGtin(value)).toBe(false);
  });

  // Each of these ends in a correct mod-10 check digit, so only the length rule can reject it.
  it.each([
    ['7 digits', '1234565'],
    ['9 digits', '123456784'],
    ['10 digits', '1234567895'],
    ['11 digits', '12345678905'],
    ['15 digits', '123456789012343'],
  ])('rejects %s', (_description, value) => {
    expect(isValidGtin(value)).toBe(false);
  });

  it.each([
    ['empty', ''],
    ['a leading space', ' 4006381333931'],
    ['a trailing space', '4006381333931 '],
    ['inner spaces', '4006 3813 3393 1'],
    ['hyphens', '400-6381-33393-1'],
    ['a letter', '400638133393X'],
    ['a minus sign', '-4006381333931'],
    ['full-width digits', '\uFF19\uFF16\uFF13\uFF18\uFF15\uFF10\uFF17\uFF14'],
  ])('rejects input with %s', (_description, value) => {
    expect(isValidGtin(value)).toBe(false);
  });
});
