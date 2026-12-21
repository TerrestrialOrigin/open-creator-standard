import { describe, it } from 'vitest';
import { expectIssue, expectOnlyIssue, expectValid, parseWithField } from '../testSupport/recordBuilders.js';
import type { ValidationResult } from '../validation/issueCodes.js';

function parseDimensions(dimensions: unknown): ValidationResult<unknown> {
  return parseWithField('physicalObject', 'dimensions', dimensions);
}

function parseOneSet(set: Record<string, unknown>): ValidationResult<unknown> {
  return parseDimensions({ sets: [set] });
}

function parsePackage(packageDimensions: unknown): ValidationResult<unknown> {
  return parseWithField('listing', 'shipping', { package: packageDimensions });
}

const SET_PATH = ['dimensions', 'sets', 0];

describe('dimension sets', () => {
  it('accepts unframed and framed sizes with a weight', () => {
    expectValid(
      parseDimensions({
        display: '40 × 30 × 2 cm (framed 52 × 42 × 4 cm)',
        sets: [
          { extent: 'overall', unit: 'cm', height: 40, width: 30, depth: 2 },
          { extent: 'framed', unit: 'cm', height: 52, width: 42, depth: 4, weight: { value: 2.5, unit: 'kg' } },
        ],
      }),
    );
  });

  it.each(['height', 'width', 'depth', 'diameter'])('accepts a set measured only by %s', (field) => {
    expectValid(parseOneSet({ extent: 'overall', unit: 'in', [field]: 12 }));
  });

  it('accepts a set measured only by weight', () => {
    expectValid(parseOneSet({ extent: 'overall', unit: 'cm', weight: { value: 3, unit: 'lb' } }));
  });

  it('rejects a set with only extent and unit with required at the set', () => {
    expectOnlyIssue(parseOneSet({ extent: 'overall', unit: 'cm' }), SET_PATH, 'required');
  });

  it.each(['overall', 'framed', 'image', 'sheet', 'platemark', 'mount'])('accepts the extent %s', (extent) => {
    expectValid(parseOneSet({ extent, unit: 'cm', height: 10 }));
  });

  it.each(['mm', 'cm', 'm', 'in', 'ft'])('accepts the unit %s', (unit) => {
    expectValid(parseOneSet({ extent: 'overall', unit, height: 10 }));
  });

  it.each(['approximate', 'sight', 'maximum', 'variable'])('accepts the qualifier %s', (qualifier) => {
    expectValid(parseOneSet({ extent: 'overall', unit: 'cm', height: 10, qualifier }));
  });

  it.each([
    ['extent', { extent: 'frame', unit: 'cm', height: 10 }],
    ['unit', { extent: 'overall', unit: 'inch', height: 10 }],
    ['qualifier', { extent: 'overall', unit: 'cm', height: 10, qualifier: 'about' }],
  ])('rejects an unknown %s with invalidValue', (field, set) => {
    expectOnlyIssue(parseOneSet(set), [...SET_PATH, field], 'invalidValue');
  });

  it.each([
    ['extent', { unit: 'cm', height: 10 }],
    ['unit', { extent: 'overall', height: 10 }],
  ])('reports a missing %s as required', (field, set) => {
    expectOnlyIssue(parseOneSet(set), [...SET_PATH, field], 'required');
  });

  it('rejects a field a set does not define with unknownField at that set', () => {
    expectOnlyIssue(parseOneSet({ extent: 'overall', unit: 'cm', height: 10, color: 'blue' }), [...SET_PATH, 'color'], 'unknownField');
  });
});

describe('lengths and weights', () => {
  it('rejects a zero height with outOfRange', () => {
    expectOnlyIssue(parseOneSet({ extent: 'overall', unit: 'cm', height: 0 }), [...SET_PATH, 'height'], 'outOfRange');
  });

  it.each([
    ['negative', -1, 'outOfRange'],
    ['above 100,000', 100_000.5, 'outOfRange'],
    ['a numeric string', '12', 'invalidType'],
  ] as const)('rejects a %s width with %s', (_name, width, code) => {
    expectOnlyIssue(parseOneSet({ extent: 'overall', unit: 'cm', width }), [...SET_PATH, 'width'], code);
  });

  it('rejects an infinite depth with invalidType, because JSON has no infinite number', () => {
    expectOnlyIssue(parseOneSet({ extent: 'overall', unit: 'cm', depth: Number.POSITIVE_INFINITY }), [...SET_PATH, 'depth'], 'invalidType');
  });

  it('accepts lengths just above 0 and exactly 100,000', () => {
    expectValid(parseOneSet({ extent: 'overall', unit: 'mm', height: 0.1, width: 100_000 }));
  });

  it('accepts a weight of exactly 1,000,000 and rejects more with outOfRange', () => {
    expectValid(parseOneSet({ extent: 'overall', unit: 'cm', weight: { value: 1_000_000, unit: 'g' } }));
    const tooHeavy = { extent: 'overall', unit: 'cm', weight: { value: 1_000_001, unit: 'g' } };
    expectOnlyIssue(parseOneSet(tooHeavy), [...SET_PATH, 'weight', 'value'], 'outOfRange');
  });

  it('rejects a zero weight with outOfRange', () => {
    expectOnlyIssue(parseOneSet({ extent: 'overall', unit: 'cm', weight: { value: 0, unit: 'kg' } }), [...SET_PATH, 'weight', 'value'], 'outOfRange');
  });

  it.each(['g', 'kg', 'oz', 'lb'])('accepts the weight unit %s', (unit) => {
    expectValid(parseOneSet({ extent: 'overall', unit: 'cm', weight: { value: 1, unit } }));
  });

  it('rejects an unknown weight unit with invalidValue', () => {
    expectOnlyIssue(parseOneSet({ extent: 'overall', unit: 'cm', weight: { value: 1, unit: 'tons' } }), [...SET_PATH, 'weight', 'unit'], 'invalidValue');
  });
});

describe('dimensions', () => {
  it('accepts a display string alone', () => {
    expectValid(parseDimensions({ display: '12 x 16 in' }));
  });

  it('rejects empty dimensions with required at dimensions', () => {
    expectOnlyIssue(parseDimensions({}), ['dimensions'], 'required');
  });

  it('rejects a repeated extent with duplicate at the second set', () => {
    const result = parseDimensions({
      sets: [
        { extent: 'framed', unit: 'cm', height: 52 },
        { extent: 'overall', unit: 'cm', height: 40 },
        { extent: 'framed', unit: 'in', height: 20.5 },
      ],
    });
    expectOnlyIssue(result, ['dimensions', 'sets', 2, 'extent'], 'duplicate');
  });

  it('rejects an empty sets list with tooShort', () => {
    expectIssue(parseDimensions({ sets: [] }), ['dimensions', 'sets'], 'tooShort');
  });

  it('rejects more sets than there are extents with tooMany', () => {
    const extents = ['overall', 'framed', 'image', 'sheet', 'platemark', 'mount', 'overall'];
    expectIssue(parseDimensions({ sets: extents.map((extent) => ({ extent, unit: 'cm', height: 1 })) }), ['dimensions', 'sets'], 'tooMany');
  });

  it('accepts a 1,000-character display and rejects 1,001 characters with tooLong', () => {
    expectValid(parseDimensions({ display: 'd'.repeat(1000) }));
    expectOnlyIssue(parseDimensions({ display: 'd'.repeat(1001) }), ['dimensions', 'display'], 'tooLong');
  });
});

describe('package dimensions', () => {
  it('accepts a full package size and weight', () => {
    expectValid(parsePackage({ unit: 'in', height: 4, width: 30, depth: 4, weight: { value: 2, unit: 'lb' } }));
  });

  it('rejects a package with only a unit with required at the package', () => {
    expectOnlyIssue(parsePackage({ unit: 'in' }), ['shipping', 'package'], 'required');
  });

  it('rejects diameter, which a package does not define, with unknownField', () => {
    expectIssue(parsePackage({ unit: 'cm', diameter: 10 }), ['shipping', 'package', 'diameter'], 'unknownField');
  });

  it('reports a missing package unit as required', () => {
    expectOnlyIssue(parsePackage({ height: 4 }), ['shipping', 'package', 'unit'], 'required');
  });

  it('rejects a zero package height with outOfRange', () => {
    expectOnlyIssue(parsePackage({ unit: 'cm', height: 0 }), ['shipping', 'package', 'height'], 'outOfRange');
  });
});
