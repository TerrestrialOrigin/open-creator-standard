import type { z } from 'zod';
import type { recordReferenceSchema } from '../common/references.js';
import type { CreativeWork } from '../records/creativeWork.js';
import type { Listing } from '../records/listing.js';
import type { OcsRecord } from '../records/recordSchemas.js';
import type { Transfer } from '../records/transfer.js';
import type { RecordType } from '../vocabularies.js';
import type { IssuePathElement } from './issueCodes.js';

type RecordReference = z.output<typeof recordReferenceSchema>;

export const REFERENCE_ISSUE_CODES = ['duplicate', 'danglingReference', 'referenceTypeMismatch'] as const;
export type ReferenceIssueCode = (typeof REFERENCE_ISSUE_CODES)[number];

/** A problem between records of one set, found by `checkReferences`. */
export interface ReferenceIssue {
  /** The record that holds the problem. */
  readonly recordId: string;
  readonly recordType: RecordType;
  /** Where in that record, e.g. `['workRef']` or `['creators', 0, 'creatorRef']`. */
  readonly path: readonly IssuePathElement[];
  readonly code: ReferenceIssueCode;
  readonly message: string;
}

export interface CheckReferencesOptions {
  /** References carrying this `registryId` are resolved too. References to other registries never are. */
  readonly localRegistryId?: string;
}

interface ReferenceSite {
  readonly path: readonly IssuePathElement[];
  readonly reference: RecordReference;
  readonly expectedType: RecordType;
}

function site(path: readonly IssuePathElement[], reference: RecordReference | undefined, expectedType: RecordType): ReferenceSite[] {
  return reference === undefined ? [] : [{ path, reference, expectedType }];
}

function assignerSites(record: OcsRecord): ReferenceSite[] {
  const identifiers = record.recordType === 'registry' ? undefined : record.identifiers;
  return (identifiers ?? []).flatMap((identifier, index) =>
    site(['identifiers', index, 'assigner', 'creatorRef'], identifier.assigner?.creatorRef, 'creator'),
  );
}

function creativeWorkSites(work: CreativeWork): ReferenceSite[] {
  return work.creators.flatMap((creator, index) => site(['creators', index, 'creatorRef'], creator.creatorRef, 'creator'));
}

function listingSites(listing: Listing): ReferenceSite[] {
  return [...site(['objectRef'], listing.objectRef, 'physicalObject'), ...site(['seller', 'creatorRef'], listing.seller?.creatorRef, 'creator')];
}

function transferSites(transfer: Transfer): ReferenceSite[] {
  return [
    ...site(['objectRef'], transfer.objectRef, 'physicalObject'),
    ...site(['listingRef'], transfer.listingRef, 'listing'),
    ...site(['fromParty', 'creatorRef'], transfer.fromParty?.creatorRef, 'creator'),
    ...site(['toParty', 'creatorRef'], transfer.toParty?.creatorRef, 'creator'),
  ];
}

function ownSites(record: OcsRecord): ReferenceSite[] {
  switch (record.recordType) {
    case 'creator':
      return [];
    case 'registry':
      return site(['ownerRef'], record.ownerRef, 'creator');
    case 'creativeWork':
      return creativeWorkSites(record);
    case 'physicalObject':
      return site(['workRef'], record.workRef, 'creativeWork');
    case 'listing':
      return listingSites(record);
    case 'transfer':
      return transferSites(record);
  }
}

/** Every reference a record holds, with the record type it must point at. */
function referenceSites(record: OcsRecord): ReferenceSite[] {
  return [...ownSites(record), ...assignerSites(record)];
}

function isLocal(reference: RecordReference, options: CheckReferencesOptions): boolean {
  return reference.registryId === undefined || reference.registryId === options.localRegistryId;
}

function duplicateIssues(records: readonly OcsRecord[]): ReferenceIssue[] {
  const seenIds = new Set<string>();
  return records.flatMap((record): ReferenceIssue[] => {
    const isDuplicate = seenIds.has(record.id);
    seenIds.add(record.id);
    return isDuplicate
      ? [{ recordId: record.id, recordType: record.recordType, path: ['id'], code: 'duplicate', message: 'Another record in the set has the same id.' }]
      : [];
  });
}

function checkSite(record: OcsRecord, referenceSite: ReferenceSite, typesById: ReadonlyMap<string, RecordType>): ReferenceIssue[] {
  const targetType = typesById.get(referenceSite.reference.id);
  const location = { recordId: record.id, recordType: record.recordType, path: referenceSite.path };
  if (targetType === undefined) {
    return [{ ...location, code: 'danglingReference', message: 'No record with this id is in the set.' }];
  }
  if (targetType !== referenceSite.expectedType) {
    const message = `This reference must point to a ${referenceSite.expectedType} record, but the record with this id is a ${targetType}.`;
    return [{ ...location, code: 'referenceTypeMismatch', message }];
  }
  return [];
}

/**
 * Checks a set of valid records against each other: duplicate ids, references to records missing from the set and
 * references to the wrong record type. Returns an empty list when the set is consistent.
 */
export function checkReferences(records: readonly OcsRecord[], options: CheckReferencesOptions = {}): ReferenceIssue[] {
  const typesById = new Map<string, RecordType>();
  for (const record of records) {
    if (!typesById.has(record.id)) {
      typesById.set(record.id, record.recordType);
    }
  }
  const referenceIssues = records.flatMap((record) =>
    referenceSites(record)
      .filter((referenceSite) => isLocal(referenceSite.reference, options))
      .flatMap((referenceSite) => checkSite(record, referenceSite, typesById)),
  );
  return [...duplicateIssues(records), ...referenceIssues];
}
