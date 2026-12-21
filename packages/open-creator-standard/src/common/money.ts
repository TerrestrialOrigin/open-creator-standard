import { z } from 'zod';

/** Non-negative decimal: no leading zeros, at most 15 integer digits and 4 decimals. */
export const MONEY_AMOUNT_PATTERN = /^(?:0|[1-9][0-9]{0,14})(?:\.[0-9]{1,4})?$/;

/** Three uppercase letters, shaped like an ISO 4217 code. */
export const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/;

/** An amount of money. The amount is a string so no floating-point rounding can occur. */
export const moneySchema = z
  .strictObject({
    amount: z.string().regex(MONEY_AMOUNT_PATTERN, {
      error: 'Must be a decimal number written as a string, e.g. "1250.00": digits only, no symbols, separators or leading zeros.',
    }),
    currency: z.string().regex(CURRENCY_CODE_PATTERN, {
      error: 'Must be a three-letter uppercase currency code such as USD or EUR.',
    }),
  })
  .meta({ id: 'Money', description: 'An amount of money as a decimal string with a currency code.' });

/** True when `amount` is a valid money amount string. */
export function isValidMoneyAmount(amount: string): boolean {
  return MONEY_AMOUNT_PATTERN.test(amount);
}
