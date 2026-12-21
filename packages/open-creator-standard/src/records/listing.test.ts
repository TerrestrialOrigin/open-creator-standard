import { describe, it } from 'vitest';
import { buildListing, expectIssue, expectOnlyIssue, expectValid, parseWithField, TEST_IDS, withoutField } from '../testSupport/recordBuilders.js';
import type { ValidationResult } from '../validation/issueCodes.js';
import { parseListing } from '../validation/parseRecord.js';

function parseListingWith(field: string, value: unknown): ValidationResult<unknown> {
  return parseWithField('listing', field, value);
}

function purchaseLink(index: number): { platform: string; url: string } {
  return { platform: 'Etsy', url: `https://www.etsy.com/listing/${index}` };
}

describe('listing record', () => {
  it('accepts a minimal listing with only objectRef and status', () => {
    expectValid(parseListing(buildListing()));
  });

  it('accepts a consigned work at a gallery with a price and a sku identifier', () => {
    expectValid(
      parseListing(
        buildListing({
          status: 'available',
          sellerRole: 'consignee',
          seller: { name: 'Art Domestique' },
          price: { amount: '1250.00', currency: 'USD' },
          identifiers: [{ type: 'sku', value: 'AD-1042', assigner: { name: 'Art Domestique' } }],
        }),
      ),
    );
  });

  it('accepts a listing with every field', () => {
    expectValid(
      parseListing(
        buildListing({
          seller: { name: 'Jane Smith', creatorRef: { id: TEST_IDS.creator } },
          sellerRole: 'creator',
          price: { amount: '450.00', currency: 'USD' },
          priceDisplay: 'shown',
          priceIncludesTax: false,
          identifiers: [{ type: 'sku', value: 'JS00004275' }],
          purchaseLinks: [{ platform: 'Etsy', url: 'https://www.etsy.com/listing/123', label: 'Buy on Etsy' }],
          shipping: { package: { unit: 'in', height: 4, width: 30, depth: 4, weight: { value: 2, unit: 'lb' } }, packaging: 'tube' },
        }),
      ),
    );
  });

  it('requires an objectRef', () => {
    expectOnlyIssue(parseListing(withoutField(buildListing(), 'objectRef')), ['objectRef'], 'required');
  });

  it('reports a missing status as the only issue, required at status', () => {
    expectOnlyIssue(parseListing(withoutField(buildListing(), 'status')), ['status'], 'required');
  });

  it.each(['available', 'reserved', 'sold', 'notForSale', 'withdrawn'])('accepts the status %s', (status) => {
    expectValid(parseListingWith('status', status));
  });

  it('rejects an unknown status with invalidValue', () => {
    expectOnlyIssue(parseListingWith('status', 'onHold'), ['status'], 'invalidValue');
  });

  it('keeps commission terms out of the standard: commissionPercent is an unknownField', () => {
    expectOnlyIssue(parseListingWith('commissionPercent', 40), ['commissionPercent'], 'unknownField');
  });
});

describe('seller and price fields', () => {
  it.each(['creator', 'owner', 'consignee', 'agent'])('accepts the seller role %s', (sellerRole) => {
    expectValid(parseListingWith('sellerRole', sellerRole));
  });

  it('rejects an unknown seller role with invalidValue', () => {
    expectOnlyIssue(parseListingWith('sellerRole', 'dealer'), ['sellerRole'], 'invalidValue');
  });

  it('rejects an empty seller with required at seller', () => {
    expectOnlyIssue(parseListingWith('seller', {}), ['seller'], 'required');
  });

  it.each(['shown', 'onRequest', 'hidden'])('accepts the price display %s', (priceDisplay) => {
    expectValid(parseListingWith('priceDisplay', priceDisplay));
  });

  it('rejects an unknown price display with invalidValue', () => {
    expectOnlyIssue(parseListingWith('priceDisplay', 'secret'), ['priceDisplay'], 'invalidValue');
  });

  it('rejects a non-boolean priceIncludesTax with invalidType', () => {
    expectOnlyIssue(parseListingWith('priceIncludesTax', 'yes'), ['priceIncludesTax'], 'invalidType');
  });

  it('rejects a formatted price at the amount path', () => {
    expectOnlyIssue(parseListingWith('price', { amount: '$1,250', currency: 'USD' }), ['price', 'amount'], 'invalidFormat');
  });
});

describe('purchase links', () => {
  it('accepts two links on the same platform with different URLs', () => {
    expectValid(parseListingWith('purchaseLinks', [purchaseLink(1), purchaseLink(2)]));
  });

  it('rejects a repeated URL with only duplicate at the second link url (Repeated purchase link)', () => {
    const repeated = { platform: 'eBay', url: purchaseLink(1).url };
    expectOnlyIssue(parseListingWith('purchaseLinks', [purchaseLink(1), repeated]), ['purchaseLinks', 1, 'url'], 'duplicate');
  });

  it('requires a platform and an https url', () => {
    expectOnlyIssue(parseListingWith('purchaseLinks', [{ url: purchaseLink(1).url }]), ['purchaseLinks', 0, 'platform'], 'required');
    const insecure = [{ platform: 'Etsy', url: 'http://www.etsy.com/listing/1' }];
    expectOnlyIssue(parseListingWith('purchaseLinks', insecure), ['purchaseLinks', 0, 'url'], 'invalidFormat');
  });

  it('accepts a 100-character platform and rejects 101 characters with tooLong', () => {
    expectValid(parseListingWith('purchaseLinks', [{ ...purchaseLink(1), platform: 'p'.repeat(100) }]));
    expectOnlyIssue(parseListingWith('purchaseLinks', [{ ...purchaseLink(1), platform: 'p'.repeat(101) }]), ['purchaseLinks', 0, 'platform'], 'tooLong');
  });

  it('rejects an empty list with tooShort', () => {
    expectOnlyIssue(parseListingWith('purchaseLinks', []), ['purchaseLinks'], 'tooShort');
  });

  it('accepts 20 links and rejects 21 with tooMany', () => {
    const links = Array.from({ length: 21 }, (_unused, index) => purchaseLink(index));
    expectValid(parseListingWith('purchaseLinks', links.slice(0, 20)));
    expectOnlyIssue(parseListingWith('purchaseLinks', links), ['purchaseLinks'], 'tooMany');
  });

  it('rejects fields a purchase link does not define with unknownField', () => {
    expectIssue(parseListingWith('purchaseLinks', [{ ...purchaseLink(1), fee: '6.5%' }]), ['purchaseLinks', 0, 'fee'], 'unknownField');
  });
});

describe('shipping', () => {
  it.each(['tube', 'box', 'crate', 'envelope', 'other'])('accepts the packaging %s alone', (packaging) => {
    expectValid(parseListingWith('shipping', { packaging }));
  });

  it('rejects an unknown packaging with invalidValue', () => {
    expectOnlyIssue(parseListingWith('shipping', { packaging: 'bag' }), ['shipping', 'packaging'], 'invalidValue');
  });

  it('rejects empty shipping with required at shipping', () => {
    expectOnlyIssue(parseListingWith('shipping', {}), ['shipping'], 'required');
  });

  it('accepts package dimensions alone', () => {
    expectValid(parseListingWith('shipping', { package: { unit: 'cm', weight: { value: 1.2, unit: 'kg' } } }));
  });
});
