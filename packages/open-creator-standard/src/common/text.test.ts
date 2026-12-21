import { describe, expect, it } from 'vitest';
import { expectInvalid, expectIssue, expectOnlyIssue, expectValid, parseWithField } from '../testSupport/recordBuilders.js';
import type { IssuePathElement, ValidationResult } from '../validation/issueCodes.js';
import { hasAtMostCodePoints } from './text.js';

function parseTitle(title: string): ValidationResult<unknown> {
  return parseWithField('creativeWork', 'title', title);
}

function parseDescription(description: string): ValidationResult<unknown> {
  return parseWithField('creativeWork', 'description', description);
}

function parseKeywords(keywords: unknown): ValidationResult<unknown> {
  return parseWithField('creativeWork', 'keywords', keywords);
}

/** A text field somewhere in a record, with the parser that reaches it. */
interface TextFieldCase {
  readonly field: string;
  readonly path: readonly IssuePathElement[];
  readonly parseWith: (text: string) => ValidationResult<unknown>;
}

/** Every multi-line field the spec names. */
const MULTI_LINE_FIELDS: readonly TextFieldCase[] = [
  { field: 'creativeWork.description', path: ['description'], parseWith: (text) => parseDescription(text) },
  { field: 'registry.description', path: ['description'], parseWith: (text) => parseWithField('registry', 'description', text) },
  { field: 'creator.biography', path: ['biography'], parseWith: (text) => parseWithField('creator', 'biography', text) },
  { field: 'privateNotes', path: ['privateNotes'], parseWith: (text) => parseWithField('creator', 'privateNotes', text) },
  {
    field: 'physicalObject.provenance',
    path: ['provenance'],
    parseWith: (text) => parseWithField('physicalObject', 'provenance', text),
  },
  {
    field: 'physicalObject.exhibitionHistory',
    path: ['exhibitionHistory'],
    parseWith: (text) => parseWithField('physicalObject', 'exhibitionHistory', text),
  },
  {
    field: 'physicalObject.literature',
    path: ['literature'],
    parseWith: (text) => parseWithField('physicalObject', 'literature', text),
  },
  {
    field: 'condition.notes',
    path: ['condition', 'notes'],
    parseWith: (text) => parseWithField('physicalObject', 'condition', { notes: text }),
  },
  {
    field: 'inscription.text',
    path: ['inscriptions', 0, 'text'],
    parseWith: (text) => parseWithField('physicalObject', 'inscriptions', [{ type: 'signature', text }]),
  },
  {
    field: 'inscription.description',
    path: ['inscriptions', 0, 'description'],
    parseWith: (text) => parseWithField('physicalObject', 'inscriptions', [{ type: 'signature', description: text }]),
  },
];

/** A sample of single-line fields across every record type. */
const SINGLE_LINE_FIELDS: readonly TextFieldCase[] = [
  { field: 'creativeWork.title', path: ['title'], parseWith: (text) => parseTitle(text) },
  { field: 'creator.name', path: ['name'], parseWith: (text) => parseWithField('creator', 'name', text) },
  { field: 'creator.nationality', path: ['nationality'], parseWith: (text) => parseWithField('creator', 'nationality', text) },
  { field: 'registry.name', path: ['name'], parseWith: (text) => parseWithField('registry', 'name', text) },
  {
    field: 'creativeWork.creatorDisplay',
    path: ['creatorDisplay'],
    parseWith: (text) => parseWithField('creativeWork', 'creatorDisplay', text),
  },
  {
    field: 'creativeWork.creators[].name',
    path: ['creators', 0, 'name'],
    parseWith: (text) => parseWithField('creativeWork', 'creators', [{ name: text }]),
  },
  { field: 'physicalObject.medium', path: ['medium'], parseWith: (text) => parseWithField('physicalObject', 'medium', text) },
  {
    field: 'inscription.position',
    path: ['inscriptions', 0, 'position'],
    parseWith: (text) => parseWithField('physicalObject', 'inscriptions', [{ type: 'signature', position: text }]),
  },
  {
    field: 'location.name',
    path: ['location', 'name'],
    parseWith: (text) => parseWithField('physicalObject', 'location', { name: text }),
  },
  {
    field: 'listing.purchaseLinks[].platform',
    path: ['purchaseLinks', 0, 'platform'],
    parseWith: (text) => parseWithField('listing', 'purchaseLinks', [{ platform: text, url: 'https://example.org/item/1' }]),
  },
  { field: 'transfer.channel', path: ['channel'], parseWith: (text) => parseWithField('transfer', 'channel', text) },
];

describe('single-line text', () => {
  it('rejects a title containing U+0007 with invalidFormat at title', () => {
    expectOnlyIssue(parseTitle('Sunset\u0007Harbor'), ['title'], 'invalidFormat');
  });

  it.each([
    ['U+0000 (null)', '\u0000'],
    ['U+0009 (tab)', '\t'],
    ['U+000A (line feed)', '\n'],
    ['U+000D (carriage return)', '\r'],
    ['U+001B (escape)', '\u001B'],
    ['U+001F (unit separator)', '\u001F'],
    ['U+007F (delete)', '\u007F'],
    ['U+2028 (line separator)', '\u2028'],
    ['U+2029 (paragraph separator)', '\u2029'],
  ])('rejects %s in a title with invalidFormat', (_name, character) => {
    expectOnlyIssue(parseTitle(`Sunset${character}Harbor`), ['title'], 'invalidFormat');
  });

  it.each(SINGLE_LINE_FIELDS)('rejects a line feed in the single-line field $field', ({ path, parseWith }) => {
    expectIssue(parseWith('first line\nsecond line'), path, 'invalidFormat');
  });

  it('accepts punctuation, accents and emoji', () => {
    expectValid(parseTitle('Étude n° 3 — “Harbor at Dusk” 🎨'));
  });
});

describe('multi-line text', () => {
  it('accepts line feeds in a description', () => {
    expectValid(parseDescription('Painted over one winter.\nVarnished in spring.\n\nSigned on the back.'));
  });

  it.each([
    ['tab', 'Column\tvalue'],
    ['carriage return', 'First\rSecond'],
    ['CRLF', 'First\r\nSecond'],
  ])('accepts a %s in a description', (_name, text) => {
    expectValid(parseDescription(text));
  });

  it.each([
    ['U+0000 (null)', '\u0000'],
    ['U+0007 (bell)', '\u0007'],
    ['U+000B (vertical tab)', '\u000B'],
    ['U+000C (form feed)', '\u000C'],
    ['U+001B (escape)', '\u001B'],
    ['U+007F (delete)', '\u007F'],
  ])('rejects %s in a description with invalidFormat', (_name, character) => {
    expectOnlyIssue(parseDescription(`Line one${character}line two`), ['description'], 'invalidFormat');
  });

  // Scenario "Line separator in a description". The spec defines control characters as U+0000–U+001F, U+007F,
  // U+2028 and U+2029, and lets multi-line fields allow only tab, line feed and carriage return among them, so the two
  // Unicode separators stay forbidden.
  it.each([
    ['U+2028 (line separator)', '\u2028'],
    ['U+2029 (paragraph separator)', '\u2029'],
  ])('rejects %s in a description with exactly one invalidFormat issue at description', (_name, character) => {
    expectOnlyIssue(parseDescription(`Line one${character}line two`), ['description'], 'invalidFormat');
  });

  it.each(MULTI_LINE_FIELDS)('the multi-line field $field accepts line feeds and rejects U+0007', ({ path, parseWith }) => {
    expectValid(parseWith('Line one\nLine two'));
    expectIssue(parseWith('Line one\u0007'), path, 'invalidFormat');
  });
});

describe('blank text', () => {
  it.each([
    ['three spaces', '   '],
    ['no-break spaces', '\u00A0\u00A0'],
    ['an ideographic space', '\u3000'],
  ])('rejects a title of %s with exactly one invalidFormat issue at title', (_name, title) => {
    expectOnlyIssue(parseTitle(title), ['title'], 'invalidFormat');
  });

  it('rejects a whitespace-only description, even with line breaks, with exactly one invalidFormat issue at description', () => {
    expectOnlyIssue(parseDescription('  \n\t\r\n '), ['description'], 'invalidFormat');
  });

  it('rejects an empty title with exactly one tooShort issue', () => {
    expectOnlyIssue(parseTitle(''), ['title'], 'tooShort');
  });

  it('rejects an empty description with exactly one tooShort issue', () => {
    expectOnlyIssue(parseDescription(''), ['description'], 'tooShort');
  });

  it('accepts "Untitled" as a title', () => {
    expectValid(parseTitle('Untitled'));
  });
});

describe('text length limits', () => {
  it('accepts a 500-character title', () => {
    expectValid(parseTitle('a'.repeat(500)));
  });

  it('rejects a 501-character title with tooLong at title', () => {
    expectOnlyIssue(parseTitle('a'.repeat(501)), ['title'], 'tooLong');
  });

  it('counts code points, so 500 emoji (1,000 UTF-16 units) fit in a title', () => {
    expectValid(parseTitle('🎨'.repeat(500)));
  });

  it('rejects 501 emoji in a title with tooLong', () => {
    expectOnlyIssue(parseTitle('🎨'.repeat(501)), ['title'], 'tooLong');
  });

  it('accepts a 200-character name and rejects 201 characters with tooLong', () => {
    expectValid(parseWithField('creator', 'name', 'n'.repeat(200)));
    expectOnlyIssue(parseWithField('creator', 'name', 'n'.repeat(201)), ['name'], 'tooLong');
  });

  it('accepts a 1,000-character medium statement and rejects 1,001 characters with tooLong', () => {
    expectValid(parseWithField('physicalObject', 'medium', 'm'.repeat(1000)));
    expectOnlyIssue(parseWithField('physicalObject', 'medium', 'm'.repeat(1001)), ['medium'], 'tooLong');
  });

  it('accepts a 20,000-character description and rejects 20,001 characters with tooLong', () => {
    expectValid(parseDescription('d'.repeat(20_000)));
    expectOnlyIssue(parseDescription('d'.repeat(20_001)), ['description'], 'tooLong');
  });

  it('rejects a title that is a number with invalidType', () => {
    expectOnlyIssue(parseWithField('creativeWork', 'title', 5), ['title'], 'invalidType');
  });
});

describe('lists of unique text entries', () => {
  it('accepts distinct entries, treating different letter case as distinct', () => {
    expectValid(parseKeywords(['harbor', 'Harbor', 'dusk']));
  });

  it('reports each repeated entry as duplicate at its own index', () => {
    const result = parseKeywords(['harbor', 'dusk', 'harbor', 'boats', 'harbor']);
    expectIssue(result, ['keywords', 2], 'duplicate');
    expectIssue(result, ['keywords', 4], 'duplicate');
    expect(expectInvalid(result)).toHaveLength(2);
  });

  it('rejects an empty list with tooShort', () => {
    expectOnlyIssue(parseKeywords([]), ['keywords'], 'tooShort');
  });

  it('accepts 50 entries and rejects 51 with tooMany', () => {
    const entries = Array.from({ length: 51 }, (_unused, index) => `keyword ${index}`);
    expectValid(parseKeywords(entries.slice(0, 50)));
    expectOnlyIssue(parseKeywords(entries), ['keywords'], 'tooMany');
  });

  it('validates each entry as single-line text', () => {
    expectOnlyIssue(parseKeywords(['harbor', 'du\nsk']), ['keywords', 1], 'invalidFormat');
    expectOnlyIssue(parseKeywords(['']), ['keywords', 0], 'tooShort');
    expectOnlyIssue(parseKeywords(['k'.repeat(201)]), ['keywords', 0], 'tooLong');
  });
});

describe('hasAtMostCodePoints', () => {
  it.each([
    ['', 0, true],
    ['a', 0, false],
    ['abc', 3, true],
    ['abcd', 3, false],
    ['🎨🎨', 2, true],
    ['🎨🎨🎨', 2, false],
    // A base letter plus a combining accent is two code points.
    ['e\u0301', 1, false],
    ['é', 1, true],
  ])('hasAtMostCodePoints(%j, %d) is %s', (text, maximum, expected) => {
    expect(hasAtMostCodePoints(text, maximum)).toBe(expected);
  });
});
