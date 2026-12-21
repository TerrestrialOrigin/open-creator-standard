/**
 * The example records as one consistent set, run through the BUILT package (imported by name): references resolve,
 * every example made public projects to a valid public record, and the art-show and sale stories hold.
 * Run `npm run build` first. No mocks.
 */
import { describe, expect, it } from 'vitest';
import {
  checkReferences,
  isCheckoutSafeSku,
  type OcsRecord,
  type OptInCategory,
  parseRecord,
  type PublicRecordOptions,
  toPublicRecord,
} from '@terrestrialorigin/open-creator-standard';
import { EXAMPLES_DIRECTORY, expectParsed, expectPublic, loadJsonFiles } from './support/conformanceSupport.js';

/** Every opt-in category enabled; the type makes a new category a compile error until it is added here. */
const EVERY_OPT_IN: Readonly<Record<OptInCategory, true>> = {
  prices: true,
  sales: true,
  purchaseLinks: true,
  condition: true,
  provenance: true,
};

const PROJECTION_CASES: readonly { readonly label: string; readonly options: PublicRecordOptions | undefined }[] = [
  { label: 'with no options', options: undefined },
  { label: 'with every opt-in', options: { include: EVERY_OPT_IN } },
];

const exampleFiles = loadJsonFiles(EXAMPLES_DIRECTORY);

const projectionCases = exampleFiles.flatMap((file) =>
  PROJECTION_CASES.map((projectionCase) => ({ fileName: file.fileName, ...projectionCase })),
);

interface ExampleRecord {
  readonly fileName: string;
  readonly record: OcsRecord;
}

function parsedExamples(): ExampleRecord[] {
  return exampleFiles.map((file) => ({ fileName: file.fileName, record: expectParsed(file.fileName, parseRecord(file.content)) }));
}

function exampleNamed(fileName: string): OcsRecord {
  const found = parsedExamples().find((example) => example.fileName === fileName);
  if (found === undefined) {
    expect.fail(`There is no example named ${fileName}.`);
  }
  return found.record;
}

function forcedPublic(record: OcsRecord): OcsRecord {
  return { ...record, visibility: 'public' };
}

function skuOf(record: OcsRecord): string | undefined {
  if (record.recordType !== 'listing') {
    expect.fail(`Expected a listing, got a ${record.recordType}.`);
  }
  return record.identifiers?.find((identifier) => identifier.type === 'sku')?.value;
}

function publicFieldsWithEveryOptIn(record: OcsRecord): string[] {
  return Object.keys(expectPublic(record.id, toPublicRecord(forcedPublic(record), { include: EVERY_OPT_IN })));
}

describe('the example set', () => {
  it('has no duplicate ids and every reference resolves inside the set', () => {
    expect(checkReferences(parsedExamples().map((example) => example.record))).toEqual([]);
  });

  it('is linked: without the painting work, the painting object reference dangles', () => {
    const withoutWork = parsedExamples().filter((example) => example.fileName !== 'artist-painting-work.json');
    const paintingObject = exampleNamed('artist-painting-object.json');
    expect(checkReferences(withoutWork.map((example) => example.record))).toEqual([
      expect.objectContaining({ recordId: paintingObject.id, path: ['workRef'], code: 'danglingReference' }),
    ]);
  });
});

describe('public projection of every example', () => {
  it.each(projectionCases)('$fileName made public, $label, projects to a valid public record', ({ fileName, options }) => {
    const publicRecord = expectPublic(fileName, toPublicRecord(forcedPublic(exampleNamed(fileName)), options));
    expect(publicRecord.visibility).toBe('public');
    expectParsed(`public ${fileName}`, parseRecord(publicRecord));
  });
});

describe('the art-show and gallery listings', () => {
  it('the art-show listing carries a checkout-safe SKU', () => {
    const sku = skuOf(exampleNamed('artist-show-listing.json'));
    expect(sku).toBe('JS00004275');
    expect(isCheckoutSafeSku(sku ?? '')).toBe(true);
  });

  it("the gallery listing keeps the gallery's own SKU format, which is valid but not checkout-safe", () => {
    const sku = skuOf(exampleNamed('gallery-listing.json'));
    expect(sku).toBe('LLG-0117-ORCH');
    expect(isCheckoutSafeSku(sku ?? '')).toBe(false);
  });
});

describe('fields that are never public', () => {
  it('the sale is private, and made public it shows no parties, listing reference or identifiers', () => {
    const sale = exampleNamed('artist-sale-transfer.json');
    expect(toPublicRecord(sale)).toEqual({ kind: 'notPublic' });
    expect(Object.keys(sale)).toEqual(expect.arrayContaining(['toParty', 'fromParty', 'listingRef', 'identifiers']));
    const publicFields = publicFieldsWithEveryOptIn(sale);
    expect(publicFields).toEqual(expect.arrayContaining(['date', 'price', 'channel']));
    for (const field of ['toParty', 'fromParty', 'listingRef', 'identifiers']) {
      expect(publicFields, `public sale contains ${field}`).not.toContain(field);
    }
  });

  it('the painting object, made public, never shows its location', () => {
    const paintingObject = exampleNamed('artist-painting-object.json');
    expect(Object.keys(paintingObject)).toContain('location');
    const publicFields = publicFieldsWithEveryOptIn(paintingObject);
    expect(publicFields).toEqual(expect.arrayContaining(['medium', 'dimensions', 'condition']));
    expect(publicFields).not.toContain('location');
  });
});
