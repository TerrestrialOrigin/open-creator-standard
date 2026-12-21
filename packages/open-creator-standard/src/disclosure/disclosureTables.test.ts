import { describe, expect, it } from 'vitest';
import { RECORD_SCHEMAS, type RecordByType } from '../records/recordSchemas.js';
import { buildAllFullRecords } from '../testSupport/fullRecords.js';
import { buildOneOfEach } from '../testSupport/recordBuilders.js';
import { RECORD_TYPES, type RecordType } from '../vocabularies.js';
import { type Disclosure, DISCLOSURE_TABLES, type DisclosureTable, OPT_IN_CATEGORIES } from './disclosureTables.js';

/** Every non-public classification the specification gives; any field not listed here is public. */
const SPEC_NON_PUBLIC: Readonly<Record<RecordType, Readonly<Record<string, Exclude<Disclosure, 'public'>>>>> = {
  creator: { privateNotes: 'private', extensions: 'private' },
  registry: { privateNotes: 'private', extensions: 'private' },
  creativeWork: { privateNotes: 'private', extensions: 'private', images: 'publicImages' },
  physicalObject: {
    privateNotes: 'private',
    extensions: 'private',
    images: 'publicImages',
    condition: 'condition',
    physicalState: 'condition',
    provenance: 'provenance',
    location: 'private',
  },
  listing: {
    privateNotes: 'private',
    extensions: 'private',
    price: 'prices',
    priceIncludesTax: 'prices',
    purchaseLinks: 'purchaseLinks',
    identifiers: 'private',
    sellerRole: 'private',
    shipping: 'private',
  },
  transfer: {
    privateNotes: 'private',
    extensions: 'private',
    date: 'sales',
    price: 'sales',
    priceIncludes: 'sales',
    channel: 'sales',
    listingRef: 'private',
    fromParty: 'private',
    toParty: 'private',
    identifiers: 'private',
  },
};

function tableKeys(recordType: RecordType): string[] {
  return Object.keys(DISCLOSURE_TABLES[recordType]);
}

interface ExampleFields {
  readonly name: string;
  readonly note?: string;
}

/** Returns its argument; exists so each compile-time check below is a single expression on one line. */
function classify<Fields>(table: DisclosureTable<Fields>): DisclosureTable<Fields> {
  return table;
}

describe('DisclosureTable: compile-time exhaustiveness', () => {
  it('accepts a table that classifies every field, optional ones included', () => {
    expect(classify<ExampleFields>({ name: 'public', note: 'private' })).toEqual({ name: 'public', note: 'private' });
  });

  it('rejects a table missing an optional field', () => {
    // @ts-expect-error -- `note` is optional in ExampleFields but still needs a classification.
    const missingOptional = classify<ExampleFields>({ name: 'public' });
    expect(Object.keys(missingOptional)).toEqual(['name']);
  });

  it('rejects a table missing a required field', () => {
    // @ts-expect-error -- `name` has no classification.
    const missingRequired = classify<ExampleFields>({ note: 'private' });
    expect(Object.keys(missingRequired)).toEqual(['note']);
  });

  it('rejects a table with a field the type does not have', () => {
    // @ts-expect-error -- `colour` is not a field of ExampleFields.
    const extraField = classify<ExampleFields>({ name: 'public', note: 'private', colour: 'public' });
    expect(Object.keys(extraField)).toContain('colour');
  });

  it('rejects a classification outside the Disclosure vocabulary', () => {
    // @ts-expect-error -- `secret` is not a Disclosure.
    const unknownClassification = classify<ExampleFields>({ name: 'public', note: 'secret' });
    expect(unknownClassification.note).toBe('secret');
  });

  it('rejects a real record table with one field left out', () => {
    const withoutShipping: Omit<DisclosureTable<RecordByType['listing']>, 'shipping'> = DISCLOSURE_TABLES.listing;
    // @ts-expect-error -- the listing field `shipping` has no classification in this table's type.
    const incompleteListingTable: DisclosureTable<RecordByType['listing']> = withoutShipping;
    expect(incompleteListingTable).toBe(DISCLOSURE_TABLES.listing);
  });
});

describe('DISCLOSURE_TABLES: runtime completeness', () => {
  it('has a table for every record type and no other', () => {
    expect(Object.keys(DISCLOSURE_TABLES).sort()).toEqual([...RECORD_TYPES].sort());
  });

  it.each(Object.values(buildAllFullRecords()))('classifies every key of the fully populated $recordType', (record) => {
    const unclassified = Object.keys(record).filter((field) => !tableKeys(record.recordType).includes(field));
    expect(unclassified).toEqual([]);
  });

  it.each(Object.values(buildAllFullRecords()))('classifies no key the fully populated $recordType lacks', (record) => {
    expect(new Set(tableKeys(record.recordType))).toEqual(new Set(Object.keys(record)));
  });

  it.each(RECORD_TYPES)('classifies exactly the fields of the %s schema', (recordType) => {
    expect(new Set(tableKeys(recordType))).toEqual(new Set(Object.keys(RECORD_SCHEMAS[recordType].shape)));
  });

  it.each(Object.values(buildOneOfEach()))('classifies every field a minimal $recordType has as public, so public records stay valid', (record) => {
    const allPublic = Object.fromEntries(Object.keys(record).map((field) => [field, 'public']));
    expect(DISCLOSURE_TABLES[record.recordType]).toMatchObject(allPublic);
  });
});

describe('DISCLOSURE_TABLES: matches the specification', () => {
  it('has the opt-in categories prices, sales, purchaseLinks, condition and provenance', () => {
    expect(OPT_IN_CATEGORIES).toEqual(['prices', 'sales', 'purchaseLinks', 'condition', 'provenance']);
  });

  it.each(RECORD_TYPES)('names only real %s fields in the expected classifications', (recordType) => {
    const unknownFields = Object.keys(SPEC_NON_PUBLIC[recordType]).filter((field) => !tableKeys(recordType).includes(field));
    expect(unknownFields).toEqual([]);
  });

  it.each(RECORD_TYPES)('classifies every %s field as the specification says', (recordType) => {
    const expected = Object.fromEntries(tableKeys(recordType).map((field) => [field, SPEC_NON_PUBLIC[recordType][field] ?? 'public']));
    expect(DISCLOSURE_TABLES[recordType]).toEqual(expected);
  });
});
