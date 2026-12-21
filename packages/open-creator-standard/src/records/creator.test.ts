import { describe, it } from 'vitest';
import { buildCreator, expectIssue, expectOnlyIssue, expectValid, parseWithField, withoutField } from '../testSupport/recordBuilders.js';
import type { ValidationResult } from '../validation/issueCodes.js';
import { parseCreator } from '../validation/parseRecord.js';

function parseCreatorWith(field: string, value: unknown): ValidationResult<unknown> {
  return parseWithField('creator', field, value);
}

function parseLifeDates(birthDate: string, deathDate: string): ValidationResult<unknown> {
  return parseCreator({ ...buildCreator(), birthDate, deathDate });
}

describe('creator record', () => {
  it('accepts a creator with only a name', () => {
    expectValid(parseCreator(buildCreator()));
  });

  it('accepts a creator with personal fields', () => {
    expectValid(parseCreator(buildCreator({ birthDate: '1975', nationality: 'American', websiteUrl: 'https://janesmith.art' })));
  });

  it('accepts a creator with every field', () => {
    expectValid(
      parseCreator(
        buildCreator({
          sortName: 'Smith, Jane',
          alternateNames: ['J. Smith', 'Jane A. Smith'],
          kind: 'person',
          birthDate: '1975-03',
          deathDate: '2060?',
          nationality: 'American',
          basedIn: 'Portland, Oregon',
          biography: 'Paints coastal scenes.\n\nStudied in Lisbon.',
          websiteUrl: 'https://janesmith.art',
          links: [{ url: 'https://www.instagram.com/janesmith', label: 'Instagram' }],
          identifiers: [{ type: 'uri', value: 'http://vocab.getty.edu/ulan/500000000' }],
        }),
      ),
    );
  });

  it('requires a name', () => {
    expectOnlyIssue(parseCreator(withoutField(buildCreator(), 'name')), ['name'], 'required');
  });

  it.each(['person', 'organization', 'collective'])('accepts the kind %s', (kind) => {
    expectValid(parseCreatorWith('kind', kind));
  });

  it('rejects an unknown kind with invalidValue', () => {
    expectOnlyIssue(parseCreatorWith('kind', 'band'), ['kind'], 'invalidValue');
  });

  it('rejects an http websiteUrl with invalidFormat', () => {
    expectOnlyIssue(parseCreatorWith('websiteUrl', 'http://janesmith.art'), ['websiteUrl'], 'invalidFormat');
  });

  it('rejects a repeated alternate name with duplicate', () => {
    expectOnlyIssue(parseCreatorWith('alternateNames', ['J. Smith', 'J. Smith']), ['alternateNames', 1], 'duplicate');
  });
});

describe('contact details are not part of the standard', () => {
  it.each(['email', 'phone', 'address', 'postalAddress', 'taxId', 'paymentDetails', 'bankAccount'])(
    'rejects %s with unknownField at that field',
    (field) => {
      expectOnlyIssue(parseCreatorWith(field, 'private value'), [field], 'unknownField');
    },
  );
});

describe('creator links', () => {
  it('accepts a link without a label', () => {
    expectValid(parseCreatorWith('links', [{ url: 'https://example.org/jane' }]));
  });

  it('rejects an empty list with tooShort', () => {
    expectOnlyIssue(parseCreatorWith('links', []), ['links'], 'tooShort');
  });

  it('accepts 20 links and rejects 21 with tooMany', () => {
    const links = Array.from({ length: 21 }, (_unused, index) => ({ url: `https://example.org/${index}` }));
    expectValid(parseCreatorWith('links', links.slice(0, 20)));
    expectOnlyIssue(parseCreatorWith('links', links), ['links'], 'tooMany');
  });

  it('rejects fields a link does not define with unknownField', () => {
    expectIssue(parseCreatorWith('links', [{ url: 'https://example.org/jane', handle: '@jane' }]), ['links', 0, 'handle'], 'unknownField');
  });

  it('requires a link url', () => {
    expectOnlyIssue(parseCreatorWith('links', [{ label: 'Instagram' }]), ['links', 0, 'url'], 'required');
  });
});

describe('life dates', () => {
  it('rejects a deathDate of 1960 for a birthDate of 1975 with only inconsistent at deathDate (Death before birth)', () => {
    expectOnlyIssue(parseLifeDates('1975', '1960'), ['deathDate'], 'inconsistent');
  });

  it('rejects a deathDate one year before the birthDate with inconsistent at deathDate', () => {
    expectOnlyIssue(parseLifeDates('1975', '1974'), ['deathDate'], 'inconsistent');
  });

  it('rejects a death day one day before the birth day', () => {
    expectOnlyIssue(parseLifeDates('1975-06-15', '1975-06-14'), ['deathDate'], 'inconsistent');
  });

  it('accepts birth and death in the same year', () => {
    expectValid(parseLifeDates('1975', '1975'));
  });

  it('compares the earliest possible birth with the latest possible death', () => {
    // Born in the 1970s, died in 1971: possible if born in 1970 or 1971.
    expectValid(parseLifeDates('197X', '1971'));
    expectValid(parseLifeDates('1971', '1970/1972'));
    expectOnlyIssue(parseLifeDates('197X', '1969'), ['deathDate'], 'inconsistent');
  });

  it('checks an interval that ends before the birth', () => {
    expectOnlyIssue(parseLifeDates('1975', '../1960'), ['deathDate'], 'inconsistent');
  });

  it('accepts a deathDate interval with an open end', () => {
    expectValid(parseLifeDates('1975', '2020/..'));
  });

  it('reports only the date format problem when a date is invalid', () => {
    expectOnlyIssue(parseLifeDates('2026-02-29', '1970'), ['birthDate'], 'invalidFormat');
  });

  it('accepts a deathDate alone', () => {
    expectValid(parseCreatorWith('deathDate', '1890'));
  });
});
