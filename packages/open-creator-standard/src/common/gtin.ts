/** GTIN-8, GTIN-12 (UPC-A), GTIN-13 (EAN) or GTIN-14: ASCII digits only. */
const GTIN_SHAPE_PATTERN = /^(?:[0-9]{8}|[0-9]{12,14})$/;

/** True when the value has the shape of a GTIN: 8, 12, 13 or 14 ASCII digits. The check digit is not examined. */
export function hasGtinShape(value: string): boolean {
  return GTIN_SHAPE_PATTERN.test(value);
}

/**
 * True for a GTIN-8, GTIN-12 (UPC-A), GTIN-13 (EAN) or GTIN-14 of digits only with a correct GS1 mod-10 check digit.
 */
export function isValidGtin(value: string): boolean {
  return hasGtinShape(value) && gs1CheckDigit(value.slice(0, -1)) === Number(value.slice(-1));
}

/** GS1 mod-10 check digit: weights 3 and 1 alternate, starting with 3 on the rightmost payload digit. */
function gs1CheckDigit(payloadDigits: string): number {
  let total = 0;
  for (let i = 0; i < payloadDigits.length; i++) {
    const digit = Number(payloadDigits.charAt(payloadDigits.length - 1 - i));
    total += i % 2 === 0 ? digit * 3 : digit;
  }
  return (10 - (total % 10)) % 10;
}
