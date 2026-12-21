import { describe, expect, it } from 'vitest';
import { expectIssue, expectOnlyIssue, expectValid, parseWithField } from '../testSupport/recordBuilders.js';
import type { ValidationResult } from '../validation/issueCodes.js';
import { isValidMoneyAmount } from './money.js';

function parseListingPrice(price: unknown): ValidationResult<unknown> {
  return parseWithField('listing', 'price', price);
}

function parseAmount(amount: unknown): ValidationResult<unknown> {
  return parseListingPrice({ amount, currency: 'USD' });
}

function parseCurrency(currency: unknown): ValidationResult<unknown> {
  return parseListingPrice({ amount: '1250.00', currency });
}

describe('money', () => {
  it('accepts { amount: "1250.00", currency: "USD" }', () => {
    expectValid(parseListingPrice({ amount: '1250.00', currency: 'USD' }));
  });

  it('uses the same money rules for a transfer price', () => {
    expectValid(parseWithField('transfer', 'price', { amount: '450.00', currency: 'USD' }));
    expectOnlyIssue(parseWithField('transfer', 'price', { amount: '$450', currency: 'USD' }), ['price', 'amount'], 'invalidFormat');
  });

  it.each(['0', '0.5', '0.0001', '7', '1250', '1250.5', '999999999999999', '999999999999999.9999'])('accepts the amount %s', (amount) => {
    expectValid(parseAmount(amount));
  });

  it.each([
    ['a currency symbol and separator', '$1,250'],
    ['a leading zero', '01250'],
    ['a negative sign', '-5'],
    ['a plus sign', '+5'],
    ['a thousands separator', '1,250.00'],
    ['a decimal comma', '1250,00'],
    ['five decimals', '1250.12345'],
    ['a trailing point', '1250.'],
    ['no integer part', '.5'],
    ['two points', '1250.5.0'],
    ['exponent notation', '1e3'],
    ['sixteen integer digits', '1000000000000000'],
    ['a double zero', '00'],
    ['surrounding whitespace', ' 1250 '],
    ['an empty string', ''],
    ['NaN', 'NaN'],
  ])('rejects an amount with %s with invalidFormat at the amount path', (_name, amount) => {
    expectOnlyIssue(parseAmount(amount), ['price', 'amount'], 'invalidFormat');
  });

  it('rejects the number 1250 with invalidType at the amount path', () => {
    expectOnlyIssue(parseAmount(1250), ['price', 'amount'], 'invalidType');
  });

  it.each(['USD', 'EUR', 'JPY', 'CHF'])('accepts the currency %s', (currency) => {
    expectValid(parseCurrency(currency));
  });

  it.each([
    ['lowercase', 'usd'],
    ['two letters', 'US'],
    ['four letters', 'USDD'],
    ['a digit', 'US1'],
    ['a symbol', '$'],
  ])('rejects a %s currency with invalidFormat at the currency path', (_name, currency) => {
    expectOnlyIssue(parseCurrency(currency), ['price', 'currency'], 'invalidFormat');
  });

  it('requires both amount and currency', () => {
    expectOnlyIssue(parseListingPrice({ amount: '10.00' }), ['price', 'currency'], 'required');
    expectOnlyIssue(parseListingPrice({ currency: 'USD' }), ['price', 'amount'], 'required');
  });

  it('rejects fields outside the money shape with unknownField', () => {
    expectIssue(parseListingPrice({ amount: '10.00', currency: 'USD', display: '$10' }), ['price', 'display'], 'unknownField');
  });
});

describe('isValidMoneyAmount', () => {
  it.each([
    ['1250.00', true],
    ['0', true],
    ['01', false],
    ['1.23456', false],
    ['-1', false],
  ])('isValidMoneyAmount(%j) is %s', (amount, expected) => {
    expect(isValidMoneyAmount(amount)).toBe(expected);
  });
});
