import { describe, expect, it } from 'vitest';
import type { OcsRecord, RecordByType } from '../records/recordSchemas.js';
import { buildAllFullRecords } from '../testSupport/fullRecords.js';
import {
  buildCreativeWork,
  buildCreator,
  buildListing,
  buildOneOfEach,
  buildPhysicalObject,
  buildRegistry,
  buildTransfer,
  TEST_IDS,
} from '../testSupport/recordBuilders.js';
import type { RecordType } from '../vocabularies.js';
import { checkReferences, REFERENCE_ISSUE_CODES } from './checkReferences.js';
import type { IssuePathElement } from './issueCodes.js';

type RecordReference = RecordByType['physicalObject']['workRef'];

/** A valid id that no record in any test set has. */
const MISSING_ID = 'c1a2b3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

/** For each expected target type, the id of a record in the consistent set that has a different type. */
const WRONG_TYPE_IDS: Readonly<Record<RecordType, string>> = {
  creator: TEST_IDS.creativeWork,
  registry: TEST_IDS.creator,
  creativeWork: TEST_IDS.creator,
  physicalObject: TEST_IDS.creativeWork,
  listing: TEST_IDS.transfer,
  transfer: TEST_IDS.listing,
};

/** The id of the record of each type in the consistent set. */
const RIGHT_TYPE_IDS: Readonly<Record<RecordType, string>> = {
  creator: TEST_IDS.creator,
  registry: TEST_IDS.registry,
  creativeWork: TEST_IDS.creativeWork,
  physicalObject: TEST_IDS.physicalObject,
  listing: TEST_IDS.listing,
  transfer: TEST_IDS.transfer,
};

/** One minimal record of every type; every reference among them resolves. */
function consistentSet(): OcsRecord[] {
  return Object.values(buildOneOfEach());
}

/** The consistent set with the record of the same type replaced by `record`. */
function consistentSetWith(record: OcsRecord): OcsRecord[] {
  return consistentSet().map((existing) => (existing.recordType === record.recordType ? record : existing));
}

/** An identifier list whose second entry's assigner points at `reference`. */
function identifiersAssignedBy(reference: RecordReference): NonNullable<RecordByType['creator']['identifiers']> {
  return [
    { type: 'inventoryNumber', value: 'A-1' },
    { type: 'sku', value: 'JS00004275', assigner: { creatorRef: reference } },
  ];
}

interface ReferenceSiteCase {
  readonly site: string;
  readonly path: readonly IssuePathElement[];
  readonly expectedType: RecordType;
  readonly build: (reference: RecordReference) => OcsRecord;
}

const ASSIGNER_PATH = ['identifiers', 1, 'assigner', 'creatorRef'] as const;

const REFERENCE_SITES: readonly ReferenceSiteCase[] = [
  { site: 'registry ownerRef', path: ['ownerRef'], expectedType: 'creator', build: (reference) => buildRegistry({ ownerRef: reference }) },
  {
    site: 'creative work creators[1].creatorRef',
    path: ['creators', 1, 'creatorRef'],
    expectedType: 'creator',
    build: (reference) =>
      buildCreativeWork({ creators: [{ name: 'Jane Smith', creatorRef: { id: TEST_IDS.creator } }, { name: 'Sam Lee', creatorRef: reference }] }),
  },
  { site: 'physical object workRef', path: ['workRef'], expectedType: 'creativeWork', build: (reference) => buildPhysicalObject({ workRef: reference }) },
  { site: 'listing objectRef', path: ['objectRef'], expectedType: 'physicalObject', build: (reference) => buildListing({ objectRef: reference }) },
  {
    site: 'listing seller.creatorRef',
    path: ['seller', 'creatorRef'],
    expectedType: 'creator',
    build: (reference) => buildListing({ seller: { creatorRef: reference } }),
  },
  { site: 'transfer objectRef', path: ['objectRef'], expectedType: 'physicalObject', build: (reference) => buildTransfer({ objectRef: reference }) },
  { site: 'transfer listingRef', path: ['listingRef'], expectedType: 'listing', build: (reference) => buildTransfer({ listingRef: reference }) },
  {
    site: 'transfer fromParty.creatorRef',
    path: ['fromParty', 'creatorRef'],
    expectedType: 'creator',
    build: (reference) => buildTransfer({ fromParty: { creatorRef: reference } }),
  },
  {
    site: 'transfer toParty.creatorRef',
    path: ['toParty', 'creatorRef'],
    expectedType: 'creator',
    build: (reference) => buildTransfer({ toParty: { name: 'Alex Collector', creatorRef: reference } }),
  },
  { site: 'creator identifier assigner', path: ASSIGNER_PATH, expectedType: 'creator', build: (reference) => buildCreator({ identifiers: identifiersAssignedBy(reference) }) },
  {
    site: 'creative work identifier assigner',
    path: ASSIGNER_PATH,
    expectedType: 'creator',
    build: (reference) => buildCreativeWork({ identifiers: identifiersAssignedBy(reference) }),
  },
  {
    site: 'physical object identifier assigner',
    path: ASSIGNER_PATH,
    expectedType: 'creator',
    build: (reference) => buildPhysicalObject({ identifiers: identifiersAssignedBy(reference) }),
  },
  { site: 'listing identifier assigner', path: ASSIGNER_PATH, expectedType: 'creator', build: (reference) => buildListing({ identifiers: identifiersAssignedBy(reference) }) },
  { site: 'transfer identifier assigner', path: ASSIGNER_PATH, expectedType: 'creator', build: (reference) => buildTransfer({ identifiers: identifiersAssignedBy(reference) }) },
];

describe('checkReferences: consistent sets', () => {
  it('returns an empty list for a creator, a work crediting it, an object of the work, a listing and a transfer', () => {
    expect(checkReferences(consistentSet())).toEqual([]);
  });

  it('returns an empty list for the fully populated records, where every reference site is filled', () => {
    expect(checkReferences(Object.values(buildAllFullRecords()))).toEqual([]);
  });

  it('returns an empty list for an empty set', () => {
    expect(checkReferences([])).toEqual([]);
  });

  it('exports the reference issue codes', () => {
    expect(REFERENCE_ISSUE_CODES).toEqual(['duplicate', 'danglingReference', 'referenceTypeMismatch']);
  });
});

describe('checkReferences: every reference site', () => {
  it.each(REFERENCE_SITES)('$site resolves when it points at a record of the expected type', ({ build, expectedType }) => {
    expect(checkReferences(consistentSetWith(build({ id: RIGHT_TYPE_IDS[expectedType] })))).toEqual([]);
  });

  it.each(REFERENCE_SITES)('$site pointing at a missing id gives one danglingReference issue', ({ build, path }) => {
    const record = build({ id: MISSING_ID });
    const issues = checkReferences(consistentSetWith(record));
    expect(issues).toEqual([expect.objectContaining({ recordId: record.id, recordType: record.recordType, path, code: 'danglingReference' })]);
    expect(issues[0]?.message).toMatch(/\w/);
  });

  it.each(REFERENCE_SITES)('$site pointing at a record of another type gives one referenceTypeMismatch issue', ({ build, path, expectedType }) => {
    const record = build({ id: WRONG_TYPE_IDS[expectedType] });
    const issues = checkReferences(consistentSetWith(record));
    expect(issues).toEqual([expect.objectContaining({ recordId: record.id, recordType: record.recordType, path, code: 'referenceTypeMismatch' })]);
    expect(issues[0]?.message).toContain(expectedType);
  });

  it.each(REFERENCE_SITES)('$site into another registry is not resolved', ({ build }) => {
    const record = build({ id: MISSING_ID, registryId: TEST_IDS.otherRegistry });
    expect(checkReferences(consistentSetWith(record), { localRegistryId: TEST_IDS.registry })).toEqual([]);
  });
});

describe('checkReferences: object pointing at a creator', () => {
  it('reports one referenceTypeMismatch naming the object and the path workRef', () => {
    const object = buildPhysicalObject({ workRef: { id: TEST_IDS.creator } });
    const issues = checkReferences([buildCreator(), buildCreativeWork(), object]);
    expect(issues).toEqual([
      expect.objectContaining({ recordId: TEST_IDS.physicalObject, recordType: 'physicalObject', path: ['workRef'], code: 'referenceTypeMismatch' }),
    ]);
  });

  it('says which type was expected and which was found', () => {
    const issues = checkReferences([buildCreator(), buildPhysicalObject({ workRef: { id: TEST_IDS.creator } })]);
    expect(issues[0]?.message).toContain('creativeWork');
    expect(issues[0]?.message).toContain('creator');
  });
});

describe('checkReferences: registries', () => {
  it('ignores a reference whose registryId differs from localRegistryId', () => {
    const object = buildPhysicalObject({ workRef: { id: MISSING_ID, registryId: TEST_IDS.otherRegistry } });
    expect(checkReferences([object], { localRegistryId: TEST_IDS.registry })).toEqual([]);
  });

  it('ignores a reference with any registryId when no localRegistryId is given', () => {
    const object = buildPhysicalObject({ workRef: { id: MISSING_ID, registryId: TEST_IDS.registry } });
    expect(checkReferences([object])).toEqual([]);
  });

  it('checks a reference whose registryId equals localRegistryId: dangling', () => {
    const object = buildPhysicalObject({ workRef: { id: MISSING_ID, registryId: TEST_IDS.registry } });
    expect(checkReferences([object], { localRegistryId: TEST_IDS.registry })).toEqual([
      expect.objectContaining({ recordId: TEST_IDS.physicalObject, path: ['workRef'], code: 'danglingReference' }),
    ]);
  });

  it('checks a reference whose registryId equals localRegistryId: wrong type', () => {
    const object = buildPhysicalObject({ workRef: { id: TEST_IDS.creator, registryId: TEST_IDS.registry } });
    expect(checkReferences([buildCreator(), object], { localRegistryId: TEST_IDS.registry })).toEqual([
      expect.objectContaining({ recordId: TEST_IDS.physicalObject, path: ['workRef'], code: 'referenceTypeMismatch' }),
    ]);
  });

  it('checks a reference without registryId whatever localRegistryId is', () => {
    const object = buildPhysicalObject({ workRef: { id: MISSING_ID } });
    expect(checkReferences([object], { localRegistryId: TEST_IDS.registry })).toEqual([
      expect.objectContaining({ path: ['workRef'], code: 'danglingReference' }),
    ]);
  });
});

describe('checkReferences: duplicate ids', () => {
  it('reports the second record sharing an id, once, at path id', () => {
    const issues = checkReferences([buildCreator(), buildRegistry({ id: TEST_IDS.creator })]);
    expect(issues).toEqual([expect.objectContaining({ recordId: TEST_IDS.creator, recordType: 'registry', path: ['id'], code: 'duplicate' })]);
    expect(issues[0]?.message).toMatch(/\w/);
  });

  it('reports the second occurrence whichever type comes first', () => {
    const issues = checkReferences([buildRegistry({ id: TEST_IDS.creator }), buildCreator()]);
    expect(issues).toEqual([expect.objectContaining({ recordType: 'creator', path: ['id'], code: 'duplicate' })]);
  });

  it('reports every occurrence after the first', () => {
    const issues = checkReferences([buildCreator(), buildCreator(), buildCreator()]);
    expect(issues.map((issue) => issue.code)).toEqual(['duplicate', 'duplicate']);
  });

  it('resolves references against the first record with an id', () => {
    const records = [buildCreator(), buildRegistry({ id: TEST_IDS.creator }), buildCreativeWork()];
    expect(checkReferences(records).map((issue) => issue.code)).toEqual(['duplicate']);
  });
});

describe('checkReferences: several problems', () => {
  it('reports every problem in the set', () => {
    const records = [
      buildCreator(),
      buildCreator(),
      buildPhysicalObject({ workRef: { id: MISSING_ID } }),
      buildListing({ objectRef: { id: TEST_IDS.creator } }),
    ];
    expect(checkReferences(records).map((issue) => [issue.recordType, issue.code])).toEqual([
      ['creator', 'duplicate'],
      ['physicalObject', 'danglingReference'],
      ['listing', 'referenceTypeMismatch'],
    ]);
  });
});
