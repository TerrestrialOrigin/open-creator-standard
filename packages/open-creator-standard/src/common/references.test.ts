import { describe, it } from 'vitest';
import { expectIssue, expectOnlyIssue, expectValid, parseWithField, TEST_IDS } from '../testSupport/recordBuilders.js';
import type { ValidationResult } from '../validation/issueCodes.js';

function parseWorkRef(workRef: unknown): ValidationResult<unknown> {
  return parseWithField('physicalObject', 'workRef', workRef);
}

function parseToParty(toParty: unknown): ValidationResult<unknown> {
  return parseWithField('transfer', 'toParty', toParty);
}

describe('record references', () => {
  it('accepts a reference with only an id (same registry)', () => {
    expectValid(parseWorkRef({ id: TEST_IDS.creativeWork }));
  });

  it('accepts a reference into another registry with a registryId and a url hint', () => {
    expectValid(
      parseWorkRef({
        id: TEST_IDS.creativeWork,
        registryId: TEST_IDS.otherRegistry,
        url: 'https://registry.example.org/works/2d1a8c5e-3b4f-4e0a-9c9d-5f4a3b2c1d0e.json',
      }),
    );
  });

  it('requires an id', () => {
    expectOnlyIssue(parseWorkRef({ registryId: TEST_IDS.otherRegistry }), ['workRef', 'id'], 'required');
  });

  it('rejects a registryId that is not a UUID with invalidFormat', () => {
    expectOnlyIssue(parseWorkRef({ id: TEST_IDS.creativeWork, registryId: 'jane-smith-studio' }), ['workRef', 'registryId'], 'invalidFormat');
  });

  it('rejects a url hint that is not https with invalidFormat', () => {
    expectOnlyIssue(parseWorkRef({ id: TEST_IDS.creativeWork, url: 'http://registry.example.org/' }), ['workRef', 'url'], 'invalidFormat');
  });

  it('rejects fields a reference does not define with unknownField', () => {
    expectOnlyIssue(parseWorkRef({ id: TEST_IDS.creativeWork, recordType: 'creativeWork' }), ['workRef', 'recordType'], 'unknownField');
  });

  it('rejects a bare id string in place of a reference object with invalidType', () => {
    expectOnlyIssue(parseWorkRef(TEST_IDS.creativeWork), ['workRef'], 'invalidType');
  });

  it('validates listing objectRef the same way', () => {
    expectOnlyIssue(parseWithField('listing', 'objectRef', { id: 'not-a-uuid' }), ['objectRef', 'id'], 'invalidFormat');
  });
});

describe('parties', () => {
  it('accepts a party with only a name', () => {
    expectValid(parseToParty({ name: 'A Collector' }));
  });

  it('accepts a party with only a creatorRef', () => {
    expectValid(parseToParty({ creatorRef: { id: TEST_IDS.creator } }));
  });

  it('accepts a party with both a name and a creatorRef', () => {
    expectValid(parseToParty({ name: 'Jane Smith', creatorRef: { id: TEST_IDS.creator } }));
  });

  it('rejects an empty party with required at the party', () => {
    expectOnlyIssue(parseToParty({}), ['toParty'], 'required');
  });

  it('rejects contact details on a party with unknownField', () => {
    expectOnlyIssue(parseToParty({ name: 'A Collector', email: 'collector@example.org' }), ['toParty', 'email'], 'unknownField');
  });

  it('validates the party name as single-line text', () => {
    expectIssue(parseToParty({ name: 'A\nCollector' }), ['toParty', 'name'], 'invalidFormat');
    expectOnlyIssue(parseToParty({ name: 'n'.repeat(201) }), ['toParty', 'name'], 'tooLong');
  });

  it('validates the party creatorRef as a reference', () => {
    expectOnlyIssue(parseToParty({ creatorRef: { id: 'jane' } }), ['toParty', 'creatorRef', 'id'], 'invalidFormat');
  });

  it('applies the same rule to a listing seller', () => {
    expectValid(parseWithField('listing', 'seller', { name: 'Art Domestique' }));
    expectOnlyIssue(parseWithField('listing', 'seller', {}), ['seller'], 'required');
  });
});
