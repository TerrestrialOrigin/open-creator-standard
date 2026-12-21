import { describe, expect, it } from 'vitest';
import type { OcsRecord } from '../records/recordSchemas.js';
import {
  buildAllFullRecords,
  buildFullCreativeWork,
  buildFullListing,
  buildFullPhysicalObject,
  buildFullTransfer,
  FULL_RECORD_IDS,
  FULL_RECORD_PUBLIC_IMAGE_IDS,
} from '../testSupport/fullRecords.js';
import {
  buildCreativeWork,
  buildListing,
  buildOneOfEach,
  buildPhysicalObject,
  expectValid,
  TEST_IDS,
} from '../testSupport/recordBuilders.js';
import { parseRecord } from '../validation/parseRecord.js';
import type { RecordType } from '../vocabularies.js';
import { type Disclosure, DISCLOSURE_TABLES, OPT_IN_CATEGORIES, type OptInCategory } from './disclosureTables.js';
import { type PublicProjection, type PublicRecordOptions, toPublicRecord } from './toPublicRecord.js';

const ALL_OPT_INS: PublicRecordOptions = {
  include: { prices: true, sales: true, purchaseLinks: true, condition: true, provenance: true },
};

const ALWAYS_PUBLIC: readonly Disclosure[] = ['public', 'publicImages'];

const LISTING_PRICE = { amount: '950.00', currency: 'EUR' } as const;

/** A seller who may be a private person: only an owner reselling a work would be named like this. */
const PRIVATE_SELLER = { name: 'Alex Collector' } as const;

/** A business seller: a gallery, the creator's agent or the creator's studio. */
const BUSINESS_SELLER = { name: 'Art Domestique' } as const;

function onlyCategory(category: OptInCategory): PublicRecordOptions {
  const include: Partial<Record<OptInCategory, boolean>> = {};
  include[category] = true;
  return { include };
}

function disclosureOf(recordType: RecordType, field: string): Disclosure | undefined {
  const table: Readonly<Record<string, Disclosure>> = DISCLOSURE_TABLES[recordType];
  return table[field];
}

function fieldsClassifiedAs(record: OcsRecord, disclosures: readonly Disclosure[]): string[] {
  return Object.keys(record).filter((field) => {
    const disclosure = disclosureOf(record.recordType, field);
    return disclosure !== undefined && disclosures.includes(disclosure);
  });
}

function pick(source: object, fields: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(Object.entries(source).filter(([field]) => fields.includes(field)));
}

function expectPublic<RecordValue extends OcsRecord>(projection: PublicProjection<RecordValue>): RecordValue {
  if (projection.kind !== 'public') {
    expect.fail(`Expected a public record, got ${JSON.stringify(projection)}`);
  }
  return projection.record;
}

function fullRecords(): OcsRecord[] {
  return Object.values(buildAllFullRecords());
}

describe('toPublicRecord: private by default', () => {
  it('projects a creative work without visibility to notPublic', () => {
    expect(toPublicRecord(buildCreativeWork())).toEqual({ kind: 'notPublic' });
  });

  it.each(Object.values(buildOneOfEach()))('projects a $recordType without visibility to notPublic, even with every opt-in', (record) => {
    expect(toPublicRecord(record, ALL_OPT_INS)).toEqual({ kind: 'notPublic' });
  });

  it.each(fullRecords())('projects a $recordType marked private to notPublic', (record) => {
    expect(toPublicRecord({ ...record, visibility: 'private' }, ALL_OPT_INS)).toEqual({ kind: 'notPublic' });
  });
});

describe('toPublicRecord: images', () => {
  it('keeps only the public front image of a public object with one unmarked image', () => {
    const front = { id: TEST_IDS.image, uri: 'assets/2026-0042/front.jpg', role: 'front', visibility: 'public' } as const;
    const unmarked = { id: TEST_IDS.secondImage, uri: 'assets/2026-0042/back.jpg', role: 'back' } as const;
    const object = buildPhysicalObject({ visibility: 'public', images: [front, unmarked] });
    expect(expectPublic(toPublicRecord(object)).images).toEqual([front]);
  });

  it('omits the images field when no image is public', () => {
    const images = [
      { id: TEST_IDS.image, uri: 'assets/front.jpg', visibility: 'private' },
      { id: TEST_IDS.secondImage, uri: 'assets/back.jpg' },
    ] as const;
    const output = expectPublic(toPublicRecord(buildCreativeWork({ visibility: 'public', images: [...images] })));
    expect(Object.keys(output)).not.toContain('images');
  });

  it.each([buildFullCreativeWork(), buildFullPhysicalObject()])('keeps every public image of a full $recordType, in order, unchanged', (record) => {
    const output = expectPublic(toPublicRecord(record));
    expect(output.images?.map((image) => image.id)).toEqual(FULL_RECORD_PUBLIC_IMAGE_IDS);
    expect(output.images?.[0]).toEqual(record.images?.find((image) => image.id === TEST_IDS.image));
  });

  it('drops private and unmarked images of a full record', () => {
    const imageIds = expectPublic(toPublicRecord(buildFullPhysicalObject())).images?.map((image) => image.id);
    expect(imageIds).not.toContain(TEST_IDS.secondImage);
    expect(imageIds).not.toContain(FULL_RECORD_IDS.unmarkedImage);
  });
});

describe('toPublicRecord: output stays inside the allowlist', () => {
  it.each(fullRecords())('with every opt-in, every field of the public $recordType is public or in an enabled category', (record) => {
    const output = expectPublic(toPublicRecord(record, ALL_OPT_INS));
    const allowed: readonly Disclosure[] = [...ALWAYS_PUBLIC, ...OPT_IN_CATEGORIES];
    expect(fieldsClassifiedAs(output, allowed)).toEqual(Object.keys(output));
  });

  it.each(fullRecords())('with no opt-ins, every field of the public $recordType is classified public', (record) => {
    const output = expectPublic(toPublicRecord(record));
    expect(fieldsClassifiedAs(output, ALWAYS_PUBLIC)).toEqual(Object.keys(output));
  });

  it.each(fullRecords())('copies every public field of the full $recordType unchanged', (record) => {
    const publicFields = fieldsClassifiedAs(record, ['public']);
    expect(pick(expectPublic(toPublicRecord(record)), publicFields)).toEqual(pick(record, publicFields));
  });

  it.each(fullRecords())('with every opt-in, copies every opt-in field of the full $recordType unchanged', (record) => {
    const optInFields = fieldsClassifiedAs(record, OPT_IN_CATEGORIES);
    expect(pick(expectPublic(toPublicRecord(record, ALL_OPT_INS)), optInFields)).toEqual(pick(record, optInFields));
  });

  it.each(fullRecords())('never copies a private field of the full $recordType, whatever the options', (record) => {
    const privateFields = fieldsClassifiedAs(record, ['private']);
    expect(privateFields.length).toBeGreaterThan(0);
    expect(pick(expectPublic(toPublicRecord(record, ALL_OPT_INS)), privateFields)).toEqual({});
  });
});

describe('toPublicRecord: opt-in categories', () => {
  it.each(OPT_IN_CATEGORIES)('enabling only %s adds exactly that category to the public fields', (category) => {
    for (const record of fullRecords()) {
      const output = expectPublic(toPublicRecord(record, onlyCategory(category)));
      expect(new Set(Object.keys(output))).toEqual(new Set(fieldsClassifiedAs(record, [...ALWAYS_PUBLIC, category])));
    }
  });

  it('treats a category set to false as off', () => {
    const output = expectPublic(toPublicRecord(buildFullListing(), { include: { prices: false } }));
    expect(Object.keys(output)).not.toContain('price');
  });

  it('treats a missing options object and an empty include like no opt-ins', () => {
    const listing = buildFullListing();
    const withoutOptions = toPublicRecord(listing);
    expect(toPublicRecord(listing, {})).toEqual(withoutOptions);
    expect(toPublicRecord(listing, { include: {} })).toEqual(withoutOptions);
  });
});

describe('toPublicRecord: listing prices', () => {
  it('leaves out the price of a public listing projected with no options', () => {
    const listing = buildListing({ visibility: 'public', price: LISTING_PRICE, priceIncludesTax: true });
    const output = expectPublic(toPublicRecord(listing));
    expect(Object.keys(output)).not.toContain('price');
    expect(Object.keys(output)).not.toContain('priceIncludesTax');
  });

  it.each(['onRequest', 'hidden'] as const)('leaves out the price when priceDisplay is %s, even with prices enabled, and keeps priceDisplay', (priceDisplay) => {
    const listing = buildListing({ visibility: 'public', price: LISTING_PRICE, priceIncludesTax: true, priceDisplay });
    const output = expectPublic(toPublicRecord(listing, ALL_OPT_INS));
    expect(Object.keys(output)).not.toContain('price');
    expect(Object.keys(output)).not.toContain('priceIncludesTax');
    expect(output.priceDisplay).toBe(priceDisplay);
  });

  it('publishes the price when priceDisplay is shown and prices are enabled', () => {
    const listing = buildListing({ visibility: 'public', price: LISTING_PRICE, priceIncludesTax: true, priceDisplay: 'shown' });
    expect(expectPublic(toPublicRecord(listing, { include: { prices: true } }))).toMatchObject({ price: LISTING_PRICE, priceIncludesTax: true, priceDisplay: 'shown' });
  });

  it('publishes the price when priceDisplay is absent and prices are enabled', () => {
    const listing = buildListing({ visibility: 'public', price: LISTING_PRICE });
    expect(expectPublic(toPublicRecord(listing, { include: { prices: true } })).price).toEqual(LISTING_PRICE);
  });
});

describe('toPublicRecord: listing seller (Private sellers are not named)', () => {
  it.each([{}, ALL_OPT_INS])('leaves out the seller when sellerRole is owner (Private collector reselling, options %j)', (options) => {
    const listing = buildListing({ visibility: 'public', sellerRole: 'owner', seller: PRIVATE_SELLER });
    const output = expectPublic(toPublicRecord(listing, options));
    expect(Object.keys(output)).not.toContain('seller');
    expect(expectValid(parseRecord(output))).toEqual(output);
  });

  it.each([{}, ALL_OPT_INS])('leaves out the seller when sellerRole is absent (options %j)', (options) => {
    const listing = buildListing({ visibility: 'public', seller: PRIVATE_SELLER });
    expect(Object.keys(expectPublic(toPublicRecord(listing, options)))).not.toContain('seller');
  });

  it('keeps the seller when sellerRole is consignee (Gallery on consignment)', () => {
    const listing = buildListing({ visibility: 'public', sellerRole: 'consignee', seller: BUSINESS_SELLER });
    expect(expectPublic(toPublicRecord(listing)).seller).toEqual(BUSINESS_SELLER);
  });

  it.each(['creator', 'agent'] as const)('keeps the seller when sellerRole is %s', (sellerRole) => {
    const listing = buildListing({ visibility: 'public', sellerRole, seller: BUSINESS_SELLER });
    expect(expectPublic(toPublicRecord(listing)).seller).toEqual(BUSINESS_SELLER);
  });

  it('keeps the seller of the full listing, whose sellerRole is creator, so the allowlist tests above include seller', () => {
    const listing = buildFullListing();
    expect(listing.sellerRole).toBe('creator');
    expect(expectPublic(toPublicRecord(listing)).seller).toEqual(listing.seller);
  });

  it.each([
    ['no opt-ins', {}, ALWAYS_PUBLIC],
    ['every opt-in', ALL_OPT_INS, [...ALWAYS_PUBLIC, ...OPT_IN_CATEGORIES]],
  ] as const)('a full listing sold by its owner publishes exactly its allowlisted fields except seller, with %s', (_label, options, disclosures) => {
    const listing = { ...buildFullListing(), sellerRole: 'owner' as const };
    const output = expectPublic(toPublicRecord(listing, options));
    const expectedFields = fieldsClassifiedAs(listing, disclosures).filter((field) => field !== 'seller');
    expect(new Set(Object.keys(output))).toEqual(new Set(expectedFields));
  });
});

describe('toPublicRecord: never-public fields', () => {
  it('never publishes the buyer, the seller party, the listing reference or the identifiers of a completed sale', () => {
    const output = expectPublic(toPublicRecord(buildFullTransfer(), ALL_OPT_INS));
    for (const field of ['toParty', 'fromParty', 'listingRef', 'identifiers']) {
      expect(Object.keys(output)).not.toContain(field);
    }
  });

  it.each([{}, ALL_OPT_INS])('never publishes the location of a public object (options %j)', (options) => {
    expect(Object.keys(expectPublic(toPublicRecord(buildFullPhysicalObject(), options)))).not.toContain('location');
  });

  it('never publishes the identifiers, seller role or shipping of a listing', () => {
    const output = expectPublic(toPublicRecord(buildFullListing(), ALL_OPT_INS));
    for (const field of ['identifiers', 'sellerRole', 'shipping']) {
      expect(Object.keys(output)).not.toContain(field);
    }
  });

  it.each(fullRecords())('never publishes privateNotes or extensions of a $recordType', (record) => {
    const output = expectPublic(toPublicRecord(record, ALL_OPT_INS));
    expect(Object.keys(output)).not.toContain('privateNotes');
    expect(Object.keys(output)).not.toContain('extensions');
  });
});

describe('toPublicRecord: public records are valid records', () => {
  it.each(fullRecords())('the public full $recordType parses, with and without opt-ins', (record) => {
    for (const options of [{}, ALL_OPT_INS]) {
      const output = expectPublic(toPublicRecord(record, options));
      expect(expectValid(parseRecord(output))).toEqual(output);
    }
  });

  it.each(Object.values(buildOneOfEach()))('a minimal $recordType made public parses', (record) => {
    const output = expectPublic(toPublicRecord({ ...record, visibility: 'public' }));
    expect(expectValid(parseRecord(output))).toEqual({ ...record, visibility: 'public' });
  });
});

describe('toPublicRecord: invalid input', () => {
  it('reports a public record with an empty title as invalid, with an issue at title', () => {
    const projection = toPublicRecord(buildCreativeWork({ visibility: 'public', title: '' }));
    expect(projection).toEqual({ kind: 'invalid', issues: [expect.objectContaining({ path: ['title'] })] });
  });

  it('reports an invalid record as invalid even when it is not marked public', () => {
    expect(toPublicRecord(buildCreativeWork({ title: '' })).kind).toBe('invalid');
  });
});

describe('toPublicRecord: input unchanged', () => {
  it.each(fullRecords())('leaves the full $recordType unchanged', (record) => {
    const before = structuredClone(record);
    toPublicRecord(record, ALL_OPT_INS);
    toPublicRecord(record);
    expect(record).toEqual(before);
  });

  it('returns new objects rather than the input or its parts', () => {
    const work = buildFullCreativeWork();
    const output = expectPublic(toPublicRecord(work));
    expect(output).not.toBe(work);
    expect(output.creators).not.toBe(work.creators);
    expect(output.images).not.toBe(work.images);
  });
});
