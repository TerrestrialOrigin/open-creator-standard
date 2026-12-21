import { describe, it } from 'vitest';
import { buildTransfer, expectOnlyIssue, expectValid, parseWithField, TEST_IDS, withoutField } from '../testSupport/recordBuilders.js';
import type { ValidationResult } from '../validation/issueCodes.js';
import { parseTransfer } from '../validation/parseRecord.js';

function parseTransferWith(field: string, value: unknown): ValidationResult<unknown> {
  return parseWithField('transfer', field, value);
}

describe('transfer record', () => {
  it('accepts a minimal transfer with objectRef, transferType and status', () => {
    expectValid(parseTransfer(buildTransfer()));
  });

  it('accepts a completed sale dated 2026-12-05 for 450.00 USD through square', () => {
    expectValid(
      parseTransfer(
        buildTransfer({
          transferType: 'sale',
          status: 'completed',
          date: '2026-12-05',
          price: { amount: '450.00', currency: 'USD' },
          channel: 'square',
        }),
      ),
    );
  });

  it('accepts a transfer with every field', () => {
    expectValid(
      parseTransfer(
        buildTransfer({
          date: '2026-12-05',
          price: { amount: '450.00', currency: 'USD' },
          priceIncludes: { shipping: true, tax: false },
          channel: 'square',
          listingRef: { id: TEST_IDS.listing },
          fromParty: { name: 'Jane Smith', creatorRef: { id: TEST_IDS.creator } },
          toParty: { name: 'A Collector' },
          identifiers: [{ type: 'other', value: 'SQ-ORDER-99812', label: 'Square order' }],
        }),
      ),
    );
  });

  it('requires an objectRef', () => {
    expectOnlyIssue(parseTransfer(withoutField(buildTransfer(), 'objectRef')), ['objectRef'], 'required');
  });

  it.each(['transferType', 'status'])('reports a missing %s as required', (field) => {
    expectOnlyIssue(parseTransfer(withoutField(buildTransfer(), field)), [field], 'required');
  });

  it.each(['sale', 'gift', 'donation', 'return', 'exchange', 'inheritance', 'other'])('accepts the transfer type %s', (transferType) => {
    expectValid(parseTransferWith('transferType', transferType));
  });

  it('rejects an unknown transfer type with invalidValue', () => {
    expectOnlyIssue(parseTransferWith('transferType', 'theft'), ['transferType'], 'invalidValue');
  });

  it.each(['pending', 'completed', 'cancelled', 'refunded'])('accepts the status %s', (status) => {
    expectValid(parseTransferWith('status', status));
  });

  it('rejects an unknown status with invalidValue', () => {
    expectOnlyIssue(parseTransferWith('status', 'done'), ['status'], 'invalidValue');
  });

  it('rejects an invalid date with invalidFormat', () => {
    expectOnlyIssue(parseTransferWith('date', '2026-13-01'), ['date'], 'invalidFormat');
  });

  it('accepts a 100-character channel and rejects 101 characters with tooLong', () => {
    expectValid(parseTransferWith('channel', 'c'.repeat(100)));
    expectOnlyIssue(parseTransferWith('channel', 'c'.repeat(101)), ['channel'], 'tooLong');
  });

  it('rejects a listingRef with an invalid id with invalidFormat', () => {
    expectOnlyIssue(parseTransferWith('listingRef', { id: 'order-1' }), ['listingRef', 'id'], 'invalidFormat');
  });
});

describe('transfer parties', () => {
  it('rejects an empty toParty with required', () => {
    expectOnlyIssue(parseTransferWith('toParty', {}), ['toParty'], 'required');
  });

  it('rejects an empty fromParty with required', () => {
    expectOnlyIssue(parseTransferWith('fromParty', {}), ['fromParty'], 'required');
  });

  it('accepts a buyer given only by name', () => {
    expectValid(parseTransferWith('toParty', { name: 'A Collector' }));
  });

  it("rejects a buyer's contact details with unknownField", () => {
    expectOnlyIssue(parseTransferWith('toParty', { name: 'A Collector', phone: '+1 555 0100' }), ['toParty', 'phone'], 'unknownField');
  });
});

describe('priceIncludes', () => {
  it('accepts shipping alone', () => {
    expectValid(parseTransferWith('priceIncludes', { shipping: true }));
  });

  it('accepts tax: false alone, because false is an answer', () => {
    expectValid(parseTransferWith('priceIncludes', { tax: false }));
  });

  it('rejects an empty priceIncludes with required', () => {
    expectOnlyIssue(parseTransferWith('priceIncludes', {}), ['priceIncludes'], 'required');
  });

  it('rejects a non-boolean value with invalidType', () => {
    expectOnlyIssue(parseTransferWith('priceIncludes', { shipping: 'yes' }), ['priceIncludes', 'shipping'], 'invalidType');
  });

  it('rejects fields priceIncludes does not define with unknownField', () => {
    expectOnlyIssue(parseTransferWith('priceIncludes', { tax: true, insurance: true }), ['priceIncludes', 'insurance'], 'unknownField');
  });
});
