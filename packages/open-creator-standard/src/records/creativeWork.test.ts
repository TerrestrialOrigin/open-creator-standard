import { describe, it } from 'vitest';
import {
  buildCreativeWork,
  expectIssue,
  expectOnlyIssue,
  expectValid,
  parseWithField,
  TEST_IDS,
  withoutField,
} from '../testSupport/recordBuilders.js';
import type { ValidationResult } from '../validation/issueCodes.js';
import { parseCreativeWork } from '../validation/parseRecord.js';

function parseWorkWith(field: string, value: unknown): ValidationResult<unknown> {
  return parseWithField('creativeWork', field, value);
}

function parseCreatorEntry(entry: Record<string, unknown>): ValidationResult<unknown> {
  return parseWorkWith('creators', [{ name: 'Jane Smith', ...entry }]);
}

describe('creative work record', () => {
  it('accepts a minimal creative work: title "Untitled" and one creator with only a name', () => {
    expectValid(parseWorkWith('creators', [{ name: 'Jane Smith' }]));
  });

  it('accepts a creative work with every field', () => {
    expectValid(
      parseCreativeWork(
        buildCreativeWork({
          title: 'Harbor at Dusk',
          alternateTitles: [{ title: 'Port au crépuscule', type: 'translated', language: 'fr' }],
          creators: [{ name: 'Jane Smith', creatorRef: { id: TEST_IDS.creator }, role: 'artist', attribution: 'by', extent: 'painting' }],
          creatorDisplay: 'Jane Smith (American, born 1975)',
          workType: 'painting',
          workTypeLabel: 'Acrylic painting',
          creation: { date: '2026-03/2026-05', display: 'spring 2026', place: 'Portland, Oregon', status: 'completed' },
          description: 'Three boats at anchor.\nPainted from life.',
          subjects: ['harbor', 'boats'],
          styles: ['impressionism'],
          keywords: ['dusk', 'water'],
          colors: ['blue', 'orange'],
          series: { name: 'Coastlines', position: '3 of 12' },
          identifiers: [{ type: 'catalogueNumber', value: 'JS-2026-042' }],
          rights: {
            copyrightNotice: '© 2026 Jane Smith',
            copyrightHolder: 'Jane Smith',
            license: { uri: 'http://rightsstatements.org/vocab/InC/1.0/', label: 'In Copyright' },
          },
          images: [{ id: TEST_IDS.image, uri: 'assets/2026-0042/front.jpg', role: 'front', isPrimary: true, visibility: 'public' }],
        }),
      ),
    );
  });

  it('requires a title', () => {
    expectOnlyIssue(parseCreativeWork(withoutField(buildCreativeWork(), 'title')), ['title'], 'required');
  });

  it('rejects an empty creators list with tooShort at creators', () => {
    expectOnlyIssue(parseWorkWith('creators', []), ['creators'], 'tooShort');
  });

  it('requires a creators list', () => {
    expectOnlyIssue(parseCreativeWork(withoutField(buildCreativeWork(), 'creators')), ['creators'], 'required');
  });

  it('requires a name on each creator entry', () => {
    expectOnlyIssue(parseWorkWith('creators', [{ creatorRef: { id: TEST_IDS.creator } }]), ['creators', 0, 'name'], 'required');
  });

  it('accepts 50 creators and rejects 51 with tooMany', () => {
    const creators = Array.from({ length: 51 }, (_unused, index) => ({ name: `Creator ${index}` }));
    expectValid(parseWorkWith('creators', creators.slice(0, 50)));
    expectOnlyIssue(parseWorkWith('creators', creators), ['creators'], 'tooMany');
  });

  it('accepts 50 identifiers and rejects 51 with only tooMany at identifiers (Too many identifiers)', () => {
    const identifiers = Array.from({ length: 51 }, (_unused, index) => ({ type: 'inventoryNumber', value: `JS-2026-${index}` }));
    expectValid(parseWorkWith('identifiers', identifiers.slice(0, 50)));
    expectOnlyIssue(parseWorkWith('identifiers', identifiers), ['identifiers'], 'tooMany');
  });
});

describe('work types', () => {
  it.each([
    'painting',
    'drawing',
    'print',
    'photograph',
    'sculpture',
    'mixedMedia',
    'collage',
    'textile',
    'ceramics',
    'glass',
    'jewelry',
    'installation',
    'digitalArt',
    'video',
    'other',
  ])('accepts the work type %s', (workType) => {
    expectValid(parseWorkWith('workType', workType));
  });

  it('rejects the work type oilPainting with invalidValue at workType', () => {
    expectOnlyIssue(parseWorkWith('workType', 'oilPainting'), ['workType'], 'invalidValue');
  });
});

describe('creator entries', () => {
  it('accepts the secondary-market attribution circleOf', () => {
    expectValid(parseCreatorEntry({ attribution: 'circleOf' }));
  });

  it.each([
    'by',
    'attributedTo',
    'formerlyAttributedTo',
    'probablyBy',
    'possiblyBy',
    'workshopOf',
    'studioOf',
    'assistantTo',
    'pupilOf',
    'associateOf',
    'followerOf',
    'circleOf',
    'schoolOf',
    'styleOf',
    'after',
    'copyistOf',
    'mannerOf',
  ])('accepts the attribution %s', (attribution) => {
    expectValid(parseCreatorEntry({ attribution }));
  });

  it('rejects an unknown attribution with invalidValue', () => {
    expectOnlyIssue(parseCreatorEntry({ attribution: 'circa' }), ['creators', 0, 'attribution'], 'invalidValue');
  });

  it.each(['artist', 'author', 'photographer', 'printer', 'publisher', 'fabricator', 'designer', 'collaborator', 'other'])(
    'accepts the role %s',
    (role) => {
      expectValid(parseCreatorEntry({ role }));
    },
  );

  it('rejects an unknown role with invalidValue', () => {
    expectOnlyIssue(parseCreatorEntry({ role: 'painter' }), ['creators', 0, 'role'], 'invalidValue');
  });

  it('rejects fields a creator entry does not define with unknownField', () => {
    expectOnlyIssue(parseCreatorEntry({ email: 'jane@example.org' }), ['creators', 0, 'email'], 'unknownField');
  });
});

describe('creation', () => {
  it('accepts a work in progress with an open-ended start date', () => {
    expectValid(parseWorkWith('creation', { date: '2026-11-03/..', status: 'inProgress' }));
  });

  it.each(['inProgress', 'completed', 'abandoned'])('accepts the status %s', (status) => {
    expectValid(parseWorkWith('creation', { status }));
  });

  it('rejects an unknown status with invalidValue', () => {
    expectOnlyIssue(parseWorkWith('creation', { status: 'done' }), ['creation', 'status'], 'invalidValue');
  });

  it('rejects an empty creation with required at creation', () => {
    expectOnlyIssue(parseWorkWith('creation', {}), ['creation'], 'required');
  });

  it('accepts a creation with only a place', () => {
    expectValid(parseWorkWith('creation', { place: 'Lisbon' }));
  });
});

describe('lists of terms', () => {
  it('rejects "Landscape" twice in subjects with duplicate at subjects[1], the repeated entry (Duplicate list entries)', () => {
    expectOnlyIssue(parseWorkWith('subjects', ['Landscape', 'Landscape']), ['subjects', 1], 'duplicate');
  });

  it.each(['styles', 'keywords', 'colors'])('rejects a repeated entry in %s with duplicate', (field) => {
    expectOnlyIssue(parseWorkWith(field, ['blue', 'green', 'blue']), [field, 2], 'duplicate');
  });

  it('accepts 20 colors and rejects 21 with tooMany', () => {
    const colors = Array.from({ length: 21 }, (_unused, index) => `color ${index}`);
    expectValid(parseWorkWith('colors', colors.slice(0, 20)));
    expectOnlyIssue(parseWorkWith('colors', colors), ['colors'], 'tooMany');
  });
});

describe('alternate titles, series and rights', () => {
  it.each(['former', 'translated', 'descriptive', 'inscribed', 'other'])('accepts the alternate title type %s', (type) => {
    expectValid(parseWorkWith('alternateTitles', [{ title: 'Another title', type }]));
  });

  it('rejects an unknown alternate title type with invalidValue', () => {
    expectOnlyIssue(parseWorkWith('alternateTitles', [{ title: 'Another title', type: 'nickname' }]), ['alternateTitles', 0, 'type'], 'invalidValue');
  });

  it('rejects an empty alternate title list with tooShort', () => {
    expectOnlyIssue(parseWorkWith('alternateTitles', []), ['alternateTitles'], 'tooShort');
  });

  it('accepts 20 alternate titles and rejects 21 with tooMany', () => {
    const titles = Array.from({ length: 21 }, (_unused, index) => ({ title: `Title ${index}` }));
    expectValid(parseWorkWith('alternateTitles', titles.slice(0, 20)));
    expectOnlyIssue(parseWorkWith('alternateTitles', titles), ['alternateTitles'], 'tooMany');
  });

  it('requires a series name', () => {
    expectOnlyIssue(parseWorkWith('series', { position: '3 of 12' }), ['series', 'name'], 'required');
  });

  it('rejects empty rights with required at rights', () => {
    expectOnlyIssue(parseWorkWith('rights', {}), ['rights'], 'required');
  });

  it('accepts rights with only a copyright notice', () => {
    expectValid(parseWorkWith('rights', { copyrightNotice: '© 2026 Jane Smith' }));
  });

  it('requires a license uri', () => {
    expectOnlyIssue(parseWorkWith('rights', { license: { label: 'In Copyright' } }), ['rights', 'license', 'uri'], 'required');
  });

  it('rejects fields rights do not define with unknownField', () => {
    expectIssue(parseWorkWith('rights', { copyrightHolder: 'Jane Smith', royaltyPercent: 10 }), ['rights', 'royaltyPercent'], 'unknownField');
  });
});
