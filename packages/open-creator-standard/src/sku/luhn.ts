const DIGITS_ONLY_PATTERN = /^[0-9]+$/;

/**
 * Luhn (mod 10) check digit for a string of decimal digits (the payload, without a check digit).
 * Returns -1 if the input is empty or contains a non-digit.
 */
export function luhnCheckDigit(payloadDigits: string): number {
  if (!DIGITS_ONLY_PATTERN.test(payloadDigits)) {
    return -1;
  }
  return (10 - (weightedPayloadSum(payloadDigits) % 10)) % 10;
}

/**
 * True when the last digit is the correct Luhn check digit for the preceding digits (at least 2 digits, digits only).
 */
export function isLuhnValid(digitsWithCheckDigit: string): boolean {
  if (!DIGITS_ONLY_PATTERN.test(digitsWithCheckDigit)) {
    return false;
  }
  // A single digit leaves an empty payload, whose check digit is -1, so it never matches: at least 2 digits are needed.
  const expectedCheckDigit = luhnCheckDigit(digitsWithCheckDigit.slice(0, -1));
  return expectedCheckDigit === Number(digitsWithCheckDigit.slice(-1));
}

/** Sums the payload digits, doubling every second digit starting with the rightmost one. */
function weightedPayloadSum(payloadDigits: string): number {
  let total = 0;
  for (let i = 0; i < payloadDigits.length; i++) {
    const digit = Number(payloadDigits.charAt(payloadDigits.length - 1 - i));
    total += i % 2 === 0 ? doubledDigitSum(digit) : digit;
  }
  return total;
}

/** Doubles a digit and adds the digits of the result (for example 7 -> 14 -> 5). */
function doubledDigitSum(digit: number): number {
  const doubled = digit * 2;
  return doubled > 9 ? doubled - 9 : doubled;
}
