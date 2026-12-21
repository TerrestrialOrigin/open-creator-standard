import { describe, expect, expectTypeOf, it } from 'vitest';
import type { CreativeWork } from '../records/creativeWork.js';
import {
  buildCreativeWork,
  buildCreator,
  buildListing,
  buildOneOfEach,
  buildPhysicalObject,
  buildRegistry,
  buildTransfer,
  expectInvalid,
  expectOnlyIssue,
  expectValid,
  parseJson,
  withField,
  withLeadingJsonMember,
  withoutField,
} from '../testSupport/recordBuilders.js';
import { buildAllFullRecords } from '../testSupport/fullRecords.js';
import { SPEC_VERSION } from '../version.js';
import type { IssuePathElement, ValidationResult } from './issueCodes.js';
import { RECORD_TYPES, RESERVED_RECORD_TYPES } from '../vocabularies.js';
import {
  parseCreativeWork,
  parseCreator,
  parseListing,
  parsePhysicalObject,
  parseRecord,
  parseRecordOfType,
  parseRegistry,
  parseTransfer,
} from './parseRecord.js';

describe('parseRecord: non-object input', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['a string', 'x'],
    ['a number', 5],
    ['a boolean', true],
    ['an array', [buildCreator()]],
    ['a function', () => buildCreator()],
    ['a bigint', 10n],
  ])('returns one invalidType issue at the root for %s', (_label, input) => {
    expectOnlyIssue(parseRecord(input), [], 'invalidType');
  });

  it('gives every issue a non-empty English message', () => {
    const issues = expectInvalid(parseRecord(null));
    expect(issues[0]?.message).toMatch(/\w+/);
  });
});

describe('parseRecord: known record types', () => {
  it.each(Object.values(buildOneOfEach()))('accepts a minimal $recordType and returns it unchanged', (record) => {
    expect(expectValid(parseRecord(record))).toEqual(record);
  });

  it.each(Object.values(buildAllFullRecords()))('accepts a fully populated $recordType and returns it unchanged', (record) => {
    expect(expectValid(parseRecord(record))).toEqual(record);
  });

  it('types an accepted creativeWork as a creative work once recordType is checked (Known record type accepted)', () => {
    const record = buildCreativeWork();
    const value = expectValid(parseRecord(record));
    if (value.recordType !== 'creativeWork') {
      expect.fail(`Expected recordType creativeWork, got ${value.recordType}.`);
    }
    expectTypeOf(value).toEqualTypeOf<CreativeWork>();
    expect(value).toEqual(record);
  });

  it('types the result of parseRecordOfType("creativeWork") as a creative work result', () => {
    const result = parseRecordOfType('creativeWork', buildCreativeWork());
    expectTypeOf(result).toEqualTypeOf<ValidationResult<CreativeWork>>();
    expect(expectValid(result).recordType).toBe('creativeWork');
  });

  it('returns a new object rather than the input', () => {
    const record = buildCreator();
    expect(expectValid(parseRecord(record))).not.toBe(record);
  });
});

describe('parseRecord: recordType', () => {
  it('reports a missing recordType as required, alone', () => {
    expectOnlyIssue(parseRecord(withoutField(buildCreativeWork(), 'recordType')), ['recordType'], 'required');
  });

  it('reports a non-string recordType as invalidType, alone', () => {
    expectOnlyIssue(parseRecord(withField(buildCreativeWork(), 'recordType', 5)), ['recordType'], 'invalidType');
  });

  it.each([...RESERVED_RECORD_TYPES])('rejects the reserved record type %s with one unknownRecordType issue', (recordType) => {
    const result = parseRecord(withField(buildCreator(), 'recordType', recordType));
    expectOnlyIssue(result, ['recordType'], 'unknownRecordType');
    expect(expectInvalid(result)[0]?.message).toContain('reserved');
  });

  it.each(['painting', 'Creator', 'artwork', ''])('rejects the unknown record type "%s" with one unknownRecordType issue', (recordType) => {
    const result = parseRecord(withField(buildCreator(), 'recordType', recordType));
    expectOnlyIssue(result, ['recordType'], 'unknownRecordType');
    expect(expectInvalid(result)[0]?.message).not.toContain('reserved');
  });

  it('lists the known record types in the unknownRecordType message', () => {
    const issues = expectInvalid(parseRecord(withField(buildCreator(), 'recordType', 'painting')));
    for (const recordType of RECORD_TYPES) {
      expect(issues[0]?.message).toContain(recordType);
    }
  });
});

describe('parseRecord: dispatch on record type', () => {
  it('reports a listing missing status with only a required issue at status', () => {
    expectOnlyIssue(parseRecord(withoutField(buildListing(), 'status')), ['status'], 'required');
  });

  it('reports a listing missing objectRef with only a required issue at objectRef', () => {
    expectOnlyIssue(parseRecord(withoutField(buildListing(), 'objectRef')), ['objectRef'], 'required');
  });

  it('validates against the declared type only: a creator field on a listing is an unknown field', () => {
    expectOnlyIssue(parseRecord(withField(buildListing(), 'name', 'Jane Smith')), ['name'], 'unknownField');
  });
});

describe('parseRecord: all problems reported', () => {
  it('returns all three issues of a work with three independent invalid fields, each at its own path', () => {
    const input = withField(withField(withField(buildCreativeWork(), 'title', 5), 'workType', 'sculpted'), 'creators', []);
    const issues = expectInvalid(parseRecord(input));
    expect(issues).toHaveLength(3);
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: ['title'], code: 'invalidType' }),
        expect.objectContaining({ path: ['workType'], code: 'invalidValue' }),
        expect.objectContaining({ path: ['creators'], code: 'tooShort' }),
      ]),
    );
  });
});

describe('parseRecord: spec version', () => {
  it('exports SPEC_VERSION 0.2.0', () => {
    expect(SPEC_VERSION).toBe('0.2.0');
  });

  it.each(['0.2.7', '0.2.0', '0.2.123456'])('accepts a valid record declaring %s', (specVersion) => {
    expect(expectValid(parseRecord(buildCreator({ specVersion }))).specVersion).toBe(specVersion);
  });

  it.each(['0.3.0', '1.0.0', '0.1.9', '0.2', '0.2.01', '0.20.0', '0.2.0-beta', '', '0.2.1234567'])(
    'rejects %s with exactly one unsupportedSpecVersion issue',
    (specVersion) => {
      expectOnlyIssue(parseRecord(buildCreator({ specVersion })), ['specVersion'], 'unsupportedSpecVersion');
    },
  );

  it('reports no field issues for a newer version, even when fields are invalid', () => {
    const input = withField(withoutField(buildCreativeWork({ specVersion: '0.3.0' }), 'title'), 'workType', 5);
    expectOnlyIssue(parseRecord(input), ['specVersion'], 'unsupportedSpecVersion');
  });

  it('checks the version before the record type', () => {
    const input = withField(buildCreator({ specVersion: '0.3.0' }), 'recordType', 'certificate');
    expectOnlyIssue(parseRecord(input), ['specVersion'], 'unsupportedSpecVersion');
  });

  it('checks the version before forbidden keys', () => {
    const input = withLeadingJsonMember(buildCreator({ specVersion: '0.3.0' }), '"__proto__":{"polluted":true}');
    expectOnlyIssue(parseRecord(input), ['specVersion'], 'unsupportedSpecVersion');
  });

  it('reports a missing specVersion as required, not as unsupported', () => {
    expectOnlyIssue(parseRecord(withoutField(buildCreator(), 'specVersion')), ['specVersion'], 'required');
  });

  it('reports a non-string specVersion as invalidType', () => {
    expectOnlyIssue(parseRecord(withField(buildCreator(), 'specVersion', 0.2)), ['specVersion'], 'invalidType');
  });
});

interface ForbiddenKeyCase {
  readonly label: string;
  readonly input: unknown;
  readonly path: readonly IssuePathElement[];
}

const FORBIDDEN_KEY_CASES: readonly ForbiddenKeyCase[] = [
  { label: '__proto__ at the root', input: withLeadingJsonMember(buildCreativeWork(), '"__proto__":{"polluted":true}'), path: ['__proto__'] },
  { label: 'constructor at the root', input: withLeadingJsonMember(buildCreativeWork(), '"constructor":{"name":"x"}'), path: ['constructor'] },
  { label: 'prototype at the root', input: withLeadingJsonMember(buildCreativeWork(), '"prototype":1'), path: ['prototype'] },
  {
    label: 'constructor in a nested object',
    input: withField(buildPhysicalObject(), 'dimensions', parseJson('{"constructor":{"x":1},"display":"50 x 40 cm"}')),
    path: ['dimensions', 'constructor'],
  },
  {
    label: '__proto__ inside an array element',
    input: withField(buildCreativeWork(), 'creators', parseJson('[{"name":"Jane Smith","__proto__":{"polluted":true}}]')),
    path: ['creators', 0, '__proto__'],
  },
  {
    label: 'prototype inside an extension value',
    input: withField(buildCreator(), 'extensions', parseJson('{"org.example.app":{"prototype":1}}')),
    path: ['extensions', 'org.example.app', 'prototype'],
  },
];

describe('parseRecord: forbidden keys', () => {
  it.each(FORBIDDEN_KEY_CASES)('reports $label as one invalidValue issue at that key', ({ input, path }) => {
    const result = parseRecord(input);
    expectOnlyIssue(result, path, 'invalidValue');
    expect(expectInvalid(result)[0]?.message).toBe('Keys named __proto__, constructor or prototype are not allowed.');
  });

  it('reports only the forbidden key even when other fields are invalid', () => {
    const input = withLeadingJsonMember(withField(buildCreativeWork(), 'title', 5), '"__proto__":{"polluted":true}');
    expectOnlyIssue(parseRecord(input), ['__proto__'], 'invalidValue');
  });

  it('does not pollute Object.prototype', () => {
    parseRecord(withLeadingJsonMember(buildCreator(), '"__proto__":{"polluted":true}'));
    expect(Reflect.get({}, 'polluted')).toBeUndefined();
  });

  it('applies the same check in the per-type parsers', () => {
    expectOnlyIssue(parseCreator(withLeadingJsonMember(buildCreator(), '"__proto__":{}')), ['__proto__'], 'invalidValue');
  });
});

describe('parseRecord: robustness', () => {
  it('does not throw on a cyclic value and reports each problem of the cyclic entry once', () => {
    const cyclic: Record<string, unknown> = { name: 'loop' };
    cyclic.self = cyclic;
    const issues = expectInvalid(parseRecord(withField(buildCreator(), 'links', [cyclic])));
    expect(issues).toEqual([
      expect.objectContaining({ path: ['links', 0, 'url'], code: 'required' }),
      expect.objectContaining({ path: ['links', 0, 'name'], code: 'unknownField' }),
      expect.objectContaining({ path: ['links', 0, 'self'], code: 'unknownField' }),
    ]);
  });
});

describe('parseRecordOfType and the per-type parsers', () => {
  it.each([
    ['parseCreator', parseCreator, buildCreator()],
    ['parseRegistry', parseRegistry, buildRegistry()],
    ['parseCreativeWork', parseCreativeWork, buildCreativeWork()],
    ['parsePhysicalObject', parsePhysicalObject, buildPhysicalObject()],
    ['parseListing', parseListing, buildListing()],
    ['parseTransfer', parseTransfer, buildTransfer()],
  ] as const)('%s accepts its own record type', (_name, parser: (input: unknown) => unknown, record) => {
    expect(parser(record)).toEqual({ ok: true, value: record });
  });

  it.each(RECORD_TYPES)('parseRecordOfType(%s) accepts a record of that type', (recordType) => {
    const record = buildOneOfEach()[recordType];
    expect(expectValid(parseRecordOfType(recordType, record))).toEqual(record);
  });

  it('parseRecordOfType rejects a record of another type with one issue at recordType', () => {
    expectOnlyIssue(parseRecordOfType('creator', buildRegistry()), ['recordType'], 'invalidValue');
  });

  it('parseCreator rejects a registry whose other fields happen to fit, with one issue at recordType', () => {
    expectOnlyIssue(parseCreator(withField(buildCreator(), 'recordType', 'registry')), ['recordType'], 'invalidValue');
  });

  it('per-type parsers reject non-objects with one invalidType issue at the root', () => {
    expectOnlyIssue(parseListing(null), [], 'invalidType');
    expectOnlyIssue(parseTransfer([]), [], 'invalidType');
  });

  it('per-type parsers reject another version with one unsupportedSpecVersion issue', () => {
    expectOnlyIssue(parseCreativeWork(withoutField(buildCreativeWork({ specVersion: '0.3.0' }), 'title')), ['specVersion'], 'unsupportedSpecVersion');
  });
});
