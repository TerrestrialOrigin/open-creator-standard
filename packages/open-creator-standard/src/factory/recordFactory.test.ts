import { describe, expect, it } from 'vitest';
import { UUID_PATTERN } from '../common/primitives.js';
import {
  buildCreativeWork,
  buildCreator,
  buildListing,
  expectInvalid,
  expectIssue,
  expectValid,
  fixedClock,
  fixedDeps,
  TEST_CREATED_AT,
  TEST_IDS,
} from '../testSupport/recordBuilders.js';
import { SPEC_VERSION } from '../version.js';
import { createRecord, type RecordDraft, updateRecord } from './recordFactory.js';

const GENERATED_ID = 'c1a2b3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const SECOND_GENERATED_ID = 'd2b3c4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e';
const NOW = '2026-12-19T18:00:00.000Z';
const LATER = '2026-12-20T08:30:00.000Z';

describe('createRecord', () => {
  it('fills id, createdAt and updatedAt from the injected generator and clock', () => {
    const draft: RecordDraft<'creator'> = { recordType: 'creator', name: 'Jane Smith' };
    const record = expectValid(createRecord<'creator'>(draft, fixedDeps([GENERATED_ID], NOW)));
    expect(record).toEqual({ specVersion: SPEC_VERSION, recordType: 'creator', id: GENERATED_ID, createdAt: NOW, updatedAt: NOW, name: 'Jane Smith' });
  });

  it('fills specVersion with SPEC_VERSION 0.2.0', () => {
    const draft: RecordDraft<'registry'> = { recordType: 'registry', name: 'Studio Registry' };
    expect(expectValid(createRecord<'registry'>(draft, fixedDeps([GENERATED_ID], NOW))).specVersion).toBe('0.2.0');
  });

  it('overwrites envelope values supplied in the draft', () => {
    const draftWithEnvelope = buildCreator({ specVersion: '0.2.5', id: TEST_IDS.revision, createdAt: '2020-01-01T00:00:00Z', updatedAt: '2020-01-02T00:00:00Z' });
    const record = expectValid(createRecord<'creator'>(draftWithEnvelope, fixedDeps([GENERATED_ID], NOW)));
    expect(record).toMatchObject({ specVersion: SPEC_VERSION, id: GENERATED_ID, createdAt: NOW, updatedAt: NOW });
  });

  it('takes one id from the generator per record', () => {
    const deps = fixedDeps([GENERATED_ID, SECOND_GENERATED_ID], NOW);
    const draft: RecordDraft<'creator'> = { recordType: 'creator', name: 'Jane Smith' };
    const first = expectValid(createRecord<'creator'>(draft, deps));
    const second = expectValid(createRecord<'creator'>(draft, deps));
    expect([first.id, second.id]).toEqual([GENERATED_ID, SECOND_GENERATED_ID]);
  });

  it('leaves out draft fields set to undefined', () => {
    const draft: RecordDraft<'creator'> = { recordType: 'creator', name: 'Jane Smith', sortName: undefined };
    const record = expectValid(createRecord<'creator'>(draft, fixedDeps([GENERATED_ID], NOW)));
    expect(Object.keys(record)).not.toContain('sortName');
  });

  it('returns ok: false for an invalid draft', () => {
    const draft: RecordDraft<'creator'> = { recordType: 'creator', name: '' };
    expectIssue(createRecord<'creator'>(draft, fixedDeps([GENERATED_ID], NOW)), ['name'], 'tooShort');
  });

  it('does not modify the draft', () => {
    const draft: RecordDraft<'creativeWork'> = { recordType: 'creativeWork', title: 'Untitled', creators: [{ name: 'Jane Smith' }] };
    const before = structuredClone(draft);
    createRecord<'creativeWork'>(draft, fixedDeps([GENERATED_ID], NOW));
    expect(draft).toEqual(before);
  });

  it('uses a random UUID and the system clock when no deps are given', () => {
    const before = Date.now();
    const record = expectValid(createRecord<'creator'>({ recordType: 'creator', name: 'Jane Smith' }));
    expect(record.id).toMatch(UUID_PATTERN);
    expect(Date.parse(record.createdAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(record.createdAt)).toBeLessThanOrEqual(Date.now());
    expect(record.updatedAt).toBe(record.createdAt);
  });
});

describe('updateRecord: identity', () => {
  it('keeps id, recordType, specVersion and createdAt even when the changes contain other values', () => {
    const original = buildCreator({ specVersion: '0.2.3' });
    const changes = {
      name: 'Jane Q. Smith',
      id: TEST_IDS.otherRegistry,
      recordType: 'registry',
      specVersion: '0.2.9',
      createdAt: '2020-01-01T00:00:00Z',
    };
    const updated = expectValid(updateRecord<'creator'>(original, changes, fixedDeps([], NOW)));
    expect(updated).toMatchObject({ id: TEST_IDS.creator, recordType: 'creator', specVersion: '0.2.3', createdAt: TEST_CREATED_AT, name: 'Jane Q. Smith' });
  });

  it('sets updatedAt from the clock, ignoring an updatedAt in the changes', () => {
    const changes = { name: 'Jane Q. Smith', updatedAt: '2030-01-01T00:00:00Z' };
    const updated = expectValid(updateRecord<'creator'>(buildCreator(), changes, { clock: fixedClock(LATER) }));
    expect(updated.updatedAt).toBe(LATER);
  });

  it('applies the changes', () => {
    const updated = expectValid(updateRecord<'listing'>(buildListing(), { status: 'sold' }, fixedDeps([], NOW)));
    expect(updated).toEqual({ ...buildListing(), status: 'sold', updatedAt: NOW });
  });

  it('removes a field whose change is undefined', () => {
    const updated = expectValid(updateRecord<'creator'>(buildCreator({ sortName: 'Smith, Jane' }), { sortName: undefined }, fixedDeps([], NOW)));
    expect(Object.keys(updated)).not.toContain('sortName');
  });

  it('does not modify the input record', () => {
    const original = buildCreativeWork({ revision: { id: TEST_IDS.revision, number: 1 } });
    const before = structuredClone(original);
    updateRecord<'creativeWork'>(original, { title: 'Harbour at Dusk' }, fixedDeps([GENERATED_ID], NOW));
    expect(original).toEqual(before);
  });
});

describe('updateRecord: revisions', () => {
  it('starts the next revision linked to the previous one when the record has a revision', () => {
    const original = buildCreativeWork({ revision: { id: TEST_IDS.revision, number: 3 } });
    const updated = expectValid(updateRecord<'creativeWork'>(original, { title: 'Harbour at Dusk' }, fixedDeps([GENERATED_ID], NOW)));
    expect(updated.revision).toEqual({ id: GENERATED_ID, number: 4, previousId: TEST_IDS.revision });
    expect(updated.id).toBe(TEST_IDS.creativeWork);
  });

  it('chains revisions over successive updates', () => {
    const deps = fixedDeps([GENERATED_ID, SECOND_GENERATED_ID], NOW);
    const original = buildCreativeWork({ revision: { id: TEST_IDS.revision, number: 1 } });
    const first = expectValid(updateRecord<'creativeWork'>(original, { title: 'First' }, deps));
    const second = expectValid(updateRecord<'creativeWork'>(first, { title: 'Second' }, deps));
    expect(second.revision).toEqual({ id: SECOND_GENERATED_ID, number: 3, previousId: GENERATED_ID });
  });

  it('adds no revision and takes no id when the record has none', () => {
    const updated = expectValid(updateRecord<'creativeWork'>(buildCreativeWork(), { title: 'Harbour at Dusk' }, fixedDeps([], NOW)));
    expect(Object.keys(updated)).not.toContain('revision');
  });

  it('ignores a revision supplied in the changes when the record has none', () => {
    const changes = { title: 'Harbour at Dusk', revision: { id: TEST_IDS.revision, number: 9 } };
    const updated = expectValid(updateRecord<'creativeWork'>(buildCreativeWork(), changes, fixedDeps([], NOW)));
    expect(Object.keys(updated)).not.toContain('revision');
  });

  it('ignores a revision supplied in the changes when the record has one', () => {
    const original = buildCreativeWork({ revision: { id: TEST_IDS.revision, number: 3 } });
    const changes = { title: 'Harbour at Dusk', revision: { id: TEST_IDS.otherRegistry, number: 9 } };
    const updated = expectValid(updateRecord<'creativeWork'>(original, changes, fixedDeps([GENERATED_ID], NOW)));
    expect(updated.revision).toEqual({ id: GENERATED_ID, number: 4, previousId: TEST_IDS.revision });
  });
});

describe('updateRecord: invalid changes', () => {
  it('returns ok: false with an issue at title when title is set to an empty string', () => {
    const result = updateRecord<'creativeWork'>(buildCreativeWork(), { title: '' }, fixedDeps([], NOW));
    expectIssue(result, ['title'], 'tooShort');
  });

  it('returns ok: false when the clock is earlier than createdAt', () => {
    const result = updateRecord<'creator'>(buildCreator(), { name: 'Jane Q. Smith' }, { clock: fixedClock('2020-01-01T00:00:00.000Z') });
    expect(expectInvalid(result)).toEqual([expect.objectContaining({ path: ['updatedAt'], code: 'inconsistent' })]);
  });
});
