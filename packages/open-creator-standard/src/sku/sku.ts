import { isLuhnValid, luhnCheckDigit } from './luhn.js';

/** Letters allowed in a SKU prefix: Crockford letters, so no I, L, O or U to confuse with 1, 0 or V. */
export const SKU_PREFIX_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ';

/** Fewest letters in a SKU prefix. */
export const SKU_PREFIX_MIN_LENGTH = 2;

/** Most letters in a SKU prefix. */
export const SKU_PREFIX_MAX_LENGTH = 4;

/** Digits in the zero-padded serial, not counting the check digit. */
export const SKU_SERIAL_DIGITS = 7;

/** Largest serial that fits in {@link SKU_SERIAL_DIGITS} digits. */
export const SKU_MAX_SERIAL = 9_999_999;

/** Shape of a checkout-safe SKU: prefix letters, then the serial digits and one check digit. Matches the shape only. */
export const CHECKOUT_SAFE_SKU_PATTERN = new RegExp(
  `^[${SKU_PREFIX_ALPHABET}]{${SKU_PREFIX_MIN_LENGTH},${SKU_PREFIX_MAX_LENGTH}}[0-9]{${SKU_SERIAL_DIGITS + 1}}$`,
);

const DIGIT_BLOCK_LENGTH = SKU_SERIAL_DIGITS + 1;
const READABLE_CHARACTER_PATTERN = /^[\p{L}\p{N}\p{P}\p{S}]$/u;
const SEPARATOR_PATTERN = /[\s\p{Pd}]+/gu;

/** The parts a checkout-safe SKU is built from. */
export interface SkuParts {
  readonly prefix: string;
  readonly serial: number;
}

/** Outcome of {@link formatSku}: the SKU, or why the parts were rejected. */
export type FormatSkuResult =
  | { readonly ok: true; readonly sku: string }
  | { readonly ok: false; readonly reason: 'invalidPrefix' | 'invalidSerial'; readonly message: string };

/**
 * Builds a checkout-safe SKU: the prefix, the serial zero-padded to 7 digits and a Luhn check digit over those
 * 7 digits, e.g. `{ prefix: 'JS', serial: 427 }` gives `JS00004275`. Returns an error result instead of throwing.
 */
export function formatSku(parts: SkuParts): FormatSkuResult {
  const prefixProblem = describePrefixProblem(parts.prefix);
  if (prefixProblem !== undefined) {
    return { ok: false, reason: 'invalidPrefix', message: prefixProblem };
  }
  if (!isValidSerial(parts.serial)) {
    return { ok: false, reason: 'invalidSerial', message: describeSerialProblem(parts.serial) };
  }
  const serialDigits = String(parts.serial).padStart(SKU_SERIAL_DIGITS, '0');
  return { ok: true, sku: `${parts.prefix}${serialDigits}${luhnCheckDigit(serialDigits)}` };
}

/**
 * True exactly for the strings {@link formatSku} can produce: the right shape, a serial of at least 1 and a correct
 * check digit.
 */
export function isCheckoutSafeSku(value: string): boolean {
  if (!CHECKOUT_SAFE_SKU_PATTERN.test(value)) {
    return false;
  }
  const digitBlock = value.slice(-DIGIT_BLOCK_LENGTH);
  return Number(digitBlock.slice(0, SKU_SERIAL_DIGITS)) >= 1 && isLuhnValid(digitBlock);
}

/**
 * Cleans up a hand-typed SKU so it can be checked: removes whitespace and dashes, uppercases, and maps the look-alike
 * letters O to 0 and I or L to 1 (safe because the prefix alphabet has none of them). Does not validate.
 */
export function normalizeSkuInput(raw: string): string {
  const uppercased = raw.replace(SEPARATOR_PATTERN, '').toUpperCase();
  return uppercased.replaceAll('O', '0').replaceAll('I', '1').replaceAll('L', '1');
}

/** Returns why the prefix cannot be used, or undefined when it is valid. */
function describePrefixProblem(prefix: string): string | undefined {
  if (prefix.length < SKU_PREFIX_MIN_LENGTH || prefix.length > SKU_PREFIX_MAX_LENGTH) {
    return `Prefix must be ${SKU_PREFIX_MIN_LENGTH} to ${SKU_PREFIX_MAX_LENGTH} letters long (got ${prefix.length})`;
  }
  const disallowedCharacters = findDisallowedPrefixCharacters(prefix);
  if (disallowedCharacters.length === 0) {
    return undefined;
  }
  return `Prefix letters not allowed: ${disallowedCharacters.map(toReadableCharacter).join(', ')}`;
}

/** Distinct characters of the prefix that are not in the alphabet, in order of first appearance. */
function findDisallowedPrefixCharacters(prefix: string): string[] {
  const disallowed = new Set<string>();
  for (const character of prefix) {
    if (!SKU_PREFIX_ALPHABET.includes(character)) {
      disallowed.add(character);
    }
  }
  return [...disallowed];
}

/** Shows a character as itself when it is visible, otherwise as its code point (for example U+0020 for a space). */
function toReadableCharacter(character: string): string {
  if (READABLE_CHARACTER_PATTERN.test(character)) {
    return character;
  }
  const codePoint = character.codePointAt(0) ?? 0;
  return `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`;
}

function isValidSerial(serial: number): boolean {
  return Number.isInteger(serial) && serial >= 1 && serial <= SKU_MAX_SERIAL;
}

function describeSerialProblem(serial: number): string {
  return `Serial must be an integer from 1 to ${SKU_MAX_SERIAL} (got ${serial})`;
}
