import { describe, expect, it } from 'vitest';
import { expectInvalid, expectIssue, expectOnlyIssue, expectValid, parseWithField, TEST_IDS } from '../testSupport/recordBuilders.js';
import type { ValidationResult } from '../validation/issueCodes.js';

function parseListingIdentifiers(identifiers: unknown): ValidationResult<unknown> {
  return parseWithField('listing', 'identifiers', identifiers);
}

function parseOneIdentifier(identifier: unknown): ValidationResult<unknown> {
  return parseListingIdentifiers([identifier]);
}

const VALUE_PATH = ['identifiers', 0, 'value'];

describe('identifier types', () => {
  it.each(['catalogueNumber', 'inventoryNumber', 'sku', 'gtin', 'catalogueRaisonne', 'accessionNumber', 'uri'])(
    'accepts the type %s',
    (type) => {
      const value = { gtin: '4006381333931', uri: 'https://example.org/works/42' }[type] ?? 'JS-2026-042';
      expectValid(parseOneIdentifier({ type, value }));
    },
  );

  it('accepts the type other with a label', () => {
    expectValid(parseOneIdentifier({ type: 'other', value: 'B-17', label: 'Storage bin' }));
  });

  it('rejects an unknown type with invalidValue', () => {
    expectOnlyIssue(parseOneIdentifier({ type: 'isbn', value: '9780000000002' }), ['identifiers', 0, 'type'], 'invalidValue');
  });

  it('reports a missing type as required', () => {
    expectOnlyIssue(parseOneIdentifier({ value: 'JS00004275' }), ['identifiers', 0, 'type'], 'required');
  });
});

describe('SKU identifiers', () => {
  it("accepts an artist's SKU with its assigner", () => {
    expectValid(parseOneIdentifier({ type: 'sku', value: 'JS00004275', assigner: { name: 'Jane Smith' } }));
  });

  it("accepts the artist's and the gallery's SKUs side by side", () => {
    expectValid(
      parseListingIdentifiers([
        { type: 'sku', value: 'JS00004275', assigner: { name: 'Jane Smith', creatorRef: { id: TEST_IDS.creator } } },
        { type: 'sku', value: 'AD-1042', assigner: { name: 'Art Domestique' } },
      ]),
    );
  });

  it.each(['JS00004275', 'ETSY-123-blue', 'A', 'sku 42 / shelf 3', 'JS00004276'])(
    'accepts the SKU %j because the sku type does not require the checkout-safe format',
    (value) => {
      expectValid(parseOneIdentifier({ type: 'sku', value }));
    },
  );
});

describe('identifier values', () => {
  it.each([
    ['a leading space', ' JS00004275'],
    ['a trailing space', 'JS00004275 '],
    ['a line feed', 'JS\n00004275'],
    ['a tab', 'JS\t00004275'],
    ['only spaces', '   '],
    ['an empty string', ''],
  ])('rejects a value with %s with invalidFormat', (_name, value) => {
    expectOnlyIssue(parseOneIdentifier({ type: 'sku', value }), VALUE_PATH, 'invalidFormat');
  });

  it('accepts inner spaces and punctuation', () => {
    expectValid(parseOneIdentifier({ type: 'inventoryNumber', value: 'Inv. no. 2026/42' }));
  });

  it('accepts a 200-character value and rejects 201 characters with tooLong only', () => {
    expectValid(parseOneIdentifier({ type: 'sku', value: 'S'.repeat(200) }));
    expectOnlyIssue(parseOneIdentifier({ type: 'sku', value: 'S'.repeat(201) }), VALUE_PATH, 'tooLong');
  });
});

describe('type-specific identifier rules', () => {
  it('requires a label when the type is other', () => {
    expectOnlyIssue(parseOneIdentifier({ type: 'other', value: 'B-17' }), ['identifiers', 0, 'label'], 'required');
  });

  it('accepts the GTIN 4006381333931', () => {
    expectValid(parseOneIdentifier({ type: 'gtin', value: '4006381333931' }));
  });

  it('rejects the GTIN 4006381333932 (bad check digit) with invalidFormat at the value', () => {
    expectOnlyIssue(parseOneIdentifier({ type: 'gtin', value: '4006381333932' }), VALUE_PATH, 'invalidFormat');
  });

  it.each(['400638133393', '40063813339311X', 'GTIN4006381333931'])('rejects the non-GTIN value %s for type gtin', (value) => {
    expectOnlyIssue(parseOneIdentifier({ type: 'gtin', value }), VALUE_PATH, 'invalidFormat');
  });

  it('applies the GTIN check digit only to the gtin type', () => {
    expectValid(parseOneIdentifier({ type: 'inventoryNumber', value: '4006381333932' }));
  });

  it.each(['https://example.org/works/42', 'http://vocab.getty.edu/ulan/500115493', 'urn:isbn:9780000000002'])(
    'accepts the uri identifier %s',
    (value) => {
      expectValid(parseOneIdentifier({ type: 'uri', value }));
    },
  );

  it.each(['example.org/works/42', 'ftp://example.org/works/42', 'javascript:alert(1)'])(
    'rejects the uri identifier %s with invalidFormat at the value',
    (value) => {
      expectOnlyIssue(parseOneIdentifier({ type: 'uri', value }), VALUE_PATH, 'invalidFormat');
    },
  );

  it('applies the URI rule only to the uri type', () => {
    expectValid(parseOneIdentifier({ type: 'catalogueNumber', value: 'example.org/works/42' }));
  });
});

describe('identifier assigners and fields', () => {
  it('rejects an empty assigner with required', () => {
    expectOnlyIssue(parseOneIdentifier({ type: 'sku', value: 'JS00004275', assigner: {} }), ['identifiers', 0, 'assigner'], 'required');
  });

  it('accepts an assigner given only by creatorRef', () => {
    expectValid(parseOneIdentifier({ type: 'sku', value: 'JS00004275', assigner: { creatorRef: { id: TEST_IDS.creator } } }));
  });

  it('rejects fields an identifier does not define with unknownField', () => {
    expectOnlyIssue(parseOneIdentifier({ type: 'sku', value: 'JS00004275', scheme: 'gallery' }), ['identifiers', 0, 'scheme'], 'unknownField');
  });

  it('validates the label as single-line text', () => {
    expectOnlyIssue(parseOneIdentifier({ type: 'other', value: 'B-17', label: 'Bin\u0007' }), ['identifiers', 0, 'label'], 'invalidFormat');
  });
});

describe('identifier lists', () => {
  it('reports a repeated type and value pair as duplicate at the repeated entry', () => {
    const result = parseListingIdentifiers([
      { type: 'sku', value: 'JS00004275' },
      { type: 'inventoryNumber', value: 'A1' },
      { type: 'sku', value: 'JS00004275', label: 'Same SKU, different label' },
    ]);
    expectOnlyIssue(result, ['identifiers', 2], 'duplicate');
  });

  it('accepts the same value under different types', () => {
    expectValid(
      parseListingIdentifiers([
        { type: 'sku', value: 'A1' },
        { type: 'inventoryNumber', value: 'A1' },
      ]),
    );
  });

  it('rejects an empty list with tooShort', () => {
    expectOnlyIssue(parseListingIdentifiers([]), ['identifiers'], 'tooShort');
  });

  it('accepts 50 identifiers and rejects 51 with tooMany', () => {
    const identifiers = Array.from({ length: 51 }, (_unused, index) => ({ type: 'sku', value: `SKU-${index}` }));
    expectValid(parseListingIdentifiers(identifiers.slice(0, 50)));
    expectOnlyIssue(parseListingIdentifiers(identifiers), ['identifiers'], 'tooMany');
  });

  it.each(['creator', 'creativeWork', 'physicalObject', 'transfer'] as const)('applies the identifier rules on a %s record', (recordType) => {
    const issues = expectInvalid(parseWithField(recordType, 'identifiers', [{ type: 'other', value: 'X' }]));
    expect(issues).toEqual([expect.objectContaining({ path: ['identifiers', 0, 'label'], code: 'required' })]);
  });

  it('accepts a catalogue raisonné number on a creative work', () => {
    expectValid(parseWithField('creativeWork', 'identifiers', [{ type: 'catalogueRaisonne', value: 'JS-CR 42' }]));
  });

  it('reports a duplicate with the same rule on every record', () => {
    const repeated = [
      { type: 'accessionNumber', value: '2026.4.1' },
      { type: 'accessionNumber', value: '2026.4.1' },
    ];
    expectIssue(parseWithField('physicalObject', 'identifiers', repeated), ['identifiers', 1], 'duplicate');
  });
});
