import { describe, expect, it } from 'vitest';
import { buildRegistry, expectInvalid, expectOnlyIssue, expectValid, parseWithField, TEST_IDS, withoutField } from '../testSupport/recordBuilders.js';
import type { ValidationResult } from '../validation/issueCodes.js';
import { parseRegistry } from '../validation/parseRecord.js';

function parseLocations(locations: unknown): ValidationResult<unknown> {
  return parseWithField('registry', 'locations', locations);
}

describe('registry record', () => {
  it('accepts a registry with only a name', () => {
    expectValid(parseRegistry(buildRegistry()));
  });

  it('accepts a registry with every field', () => {
    expectValid(
      parseRegistry(
        buildRegistry({
          description: 'Every work Jane Smith has made since 2010.\nUpdated monthly.',
          ownerRef: { id: TEST_IDS.creator },
          locations: [
            { url: 'https://janesmith.art/registry/', role: 'canonical' },
            { url: 'https://github.com/janesmith/registry', role: 'mirror' },
          ],
        }),
      ),
    );
  });

  it('requires a name', () => {
    expectOnlyIssue(parseRegistry(withoutField(buildRegistry(), 'name')), ['name'], 'required');
  });

  it('rejects an ownerRef with an invalid id with invalidFormat', () => {
    expectOnlyIssue(parseWithField('registry', 'ownerRef', { id: 'jane' }), ['ownerRef', 'id'], 'invalidFormat');
  });
});

describe('registry locations', () => {
  it('rejects two canonical locations with duplicate at the second one', () => {
    const result = parseLocations([
      { url: 'https://janesmith.art/registry/', role: 'canonical' },
      { url: 'https://github.com/janesmith/registry', role: 'canonical' },
    ]);
    expectOnlyIssue(result, ['locations', 1, 'role'], 'duplicate');
  });

  it('accepts locations that are all mirrors', () => {
    expectValid(
      parseLocations([
        { url: 'https://a.example.org/', role: 'mirror' },
        { url: 'https://b.example.org/', role: 'mirror' },
      ]),
    );
  });

  it('rejects a repeated location URL with only duplicate at the second location url (Repeated location URL)', () => {
    const result = parseLocations([
      { url: 'https://a.example.org/', role: 'canonical' },
      { url: 'https://a.example.org/', role: 'mirror' },
    ]);
    expectOnlyIssue(result, ['locations', 1, 'url'], 'duplicate');
  });

  it('reports both problems when a URL repeats as a second canonical location', () => {
    const issues = expectInvalid(
      parseLocations([
        { url: 'https://a.example.org/', role: 'canonical' },
        { url: 'https://a.example.org/', role: 'canonical' },
      ]),
    );
    expect(issues).toEqual([
      expect.objectContaining({ path: ['locations', 1, 'url'], code: 'duplicate' }),
      expect.objectContaining({ path: ['locations', 1, 'role'], code: 'duplicate' }),
    ]);
  });

  it('rejects an unknown role with invalidValue', () => {
    expectOnlyIssue(parseLocations([{ url: 'https://a.example.org/', role: 'primary' }]), ['locations', 0, 'role'], 'invalidValue');
  });

  it('reports a missing role as required', () => {
    expectOnlyIssue(parseLocations([{ url: 'https://a.example.org/' }]), ['locations', 0, 'role'], 'required');
  });

  it('rejects an http location with invalidFormat', () => {
    expectOnlyIssue(parseLocations([{ url: 'http://a.example.org/', role: 'canonical' }]), ['locations', 0, 'url'], 'invalidFormat');
  });

  it('rejects an empty list with tooShort', () => {
    expectOnlyIssue(parseLocations([]), ['locations'], 'tooShort');
  });

  it('accepts 10 locations and rejects 11 with tooMany', () => {
    const locations = Array.from({ length: 11 }, (_unused, index) => ({ url: `https://mirror${index}.example.org/`, role: 'mirror' }));
    expectValid(parseLocations(locations.slice(0, 10)));
    expectOnlyIssue(parseLocations(locations), ['locations'], 'tooMany');
  });
});
