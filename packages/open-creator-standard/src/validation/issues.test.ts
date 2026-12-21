import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  buildCreativeWork,
  buildCreator,
  buildPhysicalObject,
  buildTransfer,
  expectInvalid,
  expectIssue,
  expectOnlyIssue,
  TEST_IDS,
  withField,
  withoutField,
} from '../testSupport/recordBuilders.js';
import { formatIssuePath } from './formatIssuePath.js';
import { ISSUE_CODES, isIssueCode, type IssueCode, type ValidationIssue } from './issueCodes.js';
import { mapZodIssues } from './mapZodIssues.js';
import { parseRecord } from './parseRecord.js';

/** Runs a Zod schema on the input and maps its issues the way the package does. */
function mappedIssues(schema: z.ZodType, input: unknown): ValidationIssue[] {
  const result = schema.safeParse(input);
  if (result.success) {
    expect.fail('Expected the schema to reject the input.');
  }
  return mapZodIssues(result.error.issues, input);
}

function codesOf(issues: readonly ValidationIssue[]): IssueCode[] {
  return issues.map((issue) => issue.code);
}

describe('ISSUE_CODES', () => {
  it('is exactly the vocabulary of the specification', () => {
    expect(ISSUE_CODES).toEqual([
      'required',
      'unknownField',
      'invalidType',
      'invalidFormat',
      'invalidValue',
      'tooLong',
      'tooShort',
      'tooMany',
      'outOfRange',
      'duplicate',
      'inconsistent',
      'unsupportedSpecVersion',
      'unknownRecordType',
      'invalidJson',
      'tooLarge',
    ]);
  });

  it.each([...ISSUE_CODES])('isIssueCode accepts %s', (code) => {
    expect(isIssueCode(code)).toBe(true);
  });

  it.each(['Required', 'bogus', '', 5, null, undefined])('isIssueCode rejects %s', (value) => {
    expect(isIssueCode(value)).toBe(false);
  });
});

describe('formatIssuePath', () => {
  it.each([
    [['dimensions', 'sets', 0, 'height'], 'dimensions.sets[0].height'],
    [['title'], 'title'],
    [['creators', 0, 'creatorRef'], 'creators[0].creatorRef'],
    [['identifiers', 1, 'assigner', 'creatorRef', 'id'], 'identifiers[1].assigner.creatorRef.id'],
    [['extensions', 'org.example.app'], 'extensions["org.example.app"]'],
    [['extensions', 'org.example.app', 'items', 2], 'extensions["org.example.app"].items[2]'],
    [['org.example.app'], '["org.example.app"]'],
    [[0], '[0]'],
    [[0, 1], '[0][1]'],
    [['$ref', '_private'], '$ref._private'],
    [['1st'], '["1st"]'],
    [['with space'], '["with space"]'],
    [['say "hi"'], '["say \\"hi\\""]'],
    [[], ''],
  ])('formats %j as %s', (path, expected) => {
    expect(formatIssuePath(path)).toBe(expected);
  });

  it('formats the path of a real issue', () => {
    const input = withField(buildPhysicalObject(), 'dimensions', { sets: [{ extent: 'overall', unit: 'cm', height: 0 }] });
    const issues = expectInvalid(parseRecord(input));
    expect(issues.map((issue) => formatIssuePath(issue.path))).toEqual(['dimensions.sets[0].height']);
  });
});

describe('missing versus wrong type', () => {
  it('reports an absent title as required', () => {
    expectOnlyIssue(parseRecord(withoutField(buildCreativeWork(), 'title')), ['title'], 'required');
  });

  it('reports a title of 5 as invalidType', () => {
    expectOnlyIssue(parseRecord(withField(buildCreativeWork(), 'title', 5)), ['title'], 'invalidType');
  });

  it('reports a title explicitly set to undefined as required', () => {
    expectOnlyIssue(parseRecord(withField(buildCreativeWork(), 'title', undefined)), ['title'], 'required');
  });

  it('reports a title of null as invalidType: null is a value', () => {
    expectOnlyIssue(parseRecord(withField(buildCreativeWork(), 'title', null)), ['title'], 'invalidType');
  });

  it('reports an absent nested field as required at its full path', () => {
    const input = withField(buildPhysicalObject(), 'framing', { description: 'Oak frame' });
    expectOnlyIssue(parseRecord(input), ['framing', 'framed'], 'required');
  });

  it('reports an absent field inside an array element with a numeric index', () => {
    const input = withField(buildCreativeWork(), 'creators', [{ role: 'artist' }]);
    expectOnlyIssue(parseRecord(input), ['creators', 0, 'name'], 'required');
  });

  it('reports an absent required reference as required', () => {
    expectOnlyIssue(parseRecord(withoutField(buildPhysicalObject(), 'workRef')), ['workRef'], 'required');
  });

  it('reports an absent required enum field as required', () => {
    expectOnlyIssue(parseRecord(withoutField(buildTransfer(), 'transferType')), ['transferType'], 'required');
  });

  it('reports a reference of the wrong type as invalidType', () => {
    expectOnlyIssue(parseRecord(withField(buildPhysicalObject(), 'workRef', TEST_IDS.creativeWork)), ['workRef'], 'invalidType');
  });

  it('reports a non-integer where a whole number is expected as invalidType', () => {
    const input = withField(buildCreator(), 'revision', { id: TEST_IDS.revision, number: 1.5 });
    expectOnlyIssue(parseRecord(input), ['revision', 'number'], 'invalidType');
  });
});

describe('mapping of each Zod issue kind, through real record schemas', () => {
  it('maps unrecognized keys to one unknownField issue per key', () => {
    const input = withField(withField(buildCreator(), 'email', 'jane@example.org'), 'phone', '555-0100');
    const issues = expectInvalid(parseRecord(input));
    expect(issues).toEqual([
      expect.objectContaining({ path: ['email'], code: 'unknownField' }),
      expect.objectContaining({ path: ['phone'], code: 'unknownField' }),
    ]);
  });

  it('maps an unrecognized nested key to unknownField at its full path', () => {
    const input = withField(buildPhysicalObject(), 'dimensions', { display: '50 x 40 cm', colour: 'red' });
    expectOnlyIssue(parseRecord(input), ['dimensions', 'colour'], 'unknownField');
  });

  it('points unknownField messages at extensions', () => {
    const issues = expectInvalid(parseRecord(withField(buildCreator(), 'email', 'jane@example.org')));
    expect(issues[0]?.message).toContain('extensions');
  });

  it('maps a string over its maximum length (Zod max) to tooLong', () => {
    const input = withField(buildCreator(), 'identifiers', [{ type: 'sku', value: 'A'.repeat(201) }]);
    expectOnlyIssue(parseRecord(input), ['identifiers', 0, 'value'], 'tooLong');
  });

  it('maps text over its code-point limit (refinement) to tooLong', () => {
    expectOnlyIssue(parseRecord(withField(buildCreator(), 'name', 'a'.repeat(201))), ['name'], 'tooLong');
  });

  it('maps an empty string to tooShort', () => {
    expectOnlyIssue(parseRecord(withField(buildCreativeWork(), 'title', '')), ['title'], 'tooShort');
  });

  it('maps an empty list to tooShort', () => {
    expectOnlyIssue(parseRecord(withField(buildCreativeWork(), 'creators', [])), ['creators'], 'tooShort');
  });

  it('maps a list over its maximum length to tooMany', () => {
    const creators = Array.from({ length: 51 }, (_unused, index) => ({ name: `Creator ${index}` }));
    expectOnlyIssue(parseRecord(withField(buildCreativeWork(), 'creators', creators)), ['creators'], 'tooMany');
  });

  it('maps a number above its maximum to outOfRange', () => {
    const input = withField(buildPhysicalObject(), 'dimensions', { sets: [{ extent: 'overall', unit: 'cm', height: 100_001 }] });
    expectOnlyIssue(parseRecord(input), ['dimensions', 'sets', 0, 'height'], 'outOfRange');
  });

  it('maps a number below its minimum to outOfRange', () => {
    const input = withField(buildCreator(), 'revision', { id: TEST_IDS.revision, number: 0 });
    expectOnlyIssue(parseRecord(input), ['revision', 'number'], 'outOfRange');
  });

  it('maps a failed pattern to invalidFormat', () => {
    expectOnlyIssue(parseRecord(withField(buildCreator(), 'id', 'not-a-uuid')), ['id'], 'invalidFormat');
  });

  it('maps a malformed timestamp to invalidFormat', () => {
    expectOnlyIssue(parseRecord(withField(buildCreator(), 'createdAt', 'yesterday')), ['createdAt'], 'invalidFormat');
  });

  it('maps a rejected record key (an extension namespace) to invalidFormat', () => {
    const result = parseRecord(withField(buildCreator(), 'extensions', { NotANamespace: 1 }));
    expectOnlyIssue(result, ['extensions', 'NotANamespace'], 'invalidFormat');
    expect(expectInvalid(result)[0]?.message).toBe('This key is not allowed here.');
  });

  it('maps a value outside a closed vocabulary to invalidValue', () => {
    expectOnlyIssue(parseRecord(withField(buildCreativeWork(), 'workType', 'sculpted')), ['workType'], 'invalidValue');
  });

  it('maps a refinement that declares duplicate to duplicate', () => {
    const input = withField(buildCreator(), 'alternateNames', ['J. Smith', 'J. Smith']);
    expectOnlyIssue(parseRecord(input), ['alternateNames', 1], 'duplicate');
  });

  it('maps a refinement that declares inconsistent to inconsistent', () => {
    const input = buildCreator({ createdAt: '2026-12-02T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' });
    expectOnlyIssue(parseRecord(input), ['updatedAt'], 'inconsistent');
  });

  it('maps a refinement that declares required to required', () => {
    expectOnlyIssue(parseRecord(withField(buildCreativeWork(), 'creation', {})), ['creation'], 'required');
  });

  it('gives every issue a code from the vocabulary and a non-empty message', () => {
    const input = withField(withField(withField(buildCreativeWork(), 'title', ''), 'colour', 'red'), 'creators', [{ name: 5 }]);
    const issues = expectInvalid(parseRecord(input));
    // title tooShort, creators[0].name invalidType and colour unknownField: one issue each.
    expect(issues).toHaveLength(3);
    for (const issue of issues) {
      expect(isIssueCode(issue.code)).toBe(true);
      expect(issue.message.trim()).not.toBe('');
    }
  });
});

describe('mapZodIssues on issue kinds the record schemas do not produce', () => {
  it('maps a custom issue without a declared code to invalidValue', () => {
    const schema = z.string().refine(() => false, { error: 'Never valid.' });
    expect(mappedIssues(schema, 'text')).toEqual([{ path: [], code: 'invalidValue', message: 'Never valid.' }]);
  });

  it('maps a custom issue whose declared code is not in the vocabulary to invalidValue', () => {
    const schema = z.string().refine(() => false, { error: 'Never valid.', params: { ocsCode: 'notACode' } });
    expect(codesOf(mappedIssues(schema, 'text'))).toEqual(['invalidValue']);
  });

  it('maps a custom issue with a declared vocabulary code to that code', () => {
    const schema = z.string().refine(() => false, { error: 'Never valid.', params: { ocsCode: 'tooLarge' } });
    expect(codesOf(mappedIssues(schema, 'text'))).toEqual(['tooLarge']);
  });

  it('maps a failed union to invalidValue', () => {
    expect(codesOf(mappedIssues(z.union([z.string(), z.number()]), true))).toEqual(['invalidValue']);
  });

  it('maps a failed multiple-of check to invalidValue', () => {
    expect(codesOf(mappedIssues(z.number().multipleOf(5), 3))).toEqual(['invalidValue']);
  });

  it('maps a size limit on other origins (date) to outOfRange', () => {
    const schema = z.date().max(new Date('2026-01-01T00:00:00Z'));
    expect(codesOf(mappedIssues(schema, new Date('2026-06-01T00:00:00Z')))).toEqual(['outOfRange']);
  });

  it('keeps the order of issues and expands unrecognized keys in place', () => {
    const schema = z.strictObject({ first: z.string(), last: z.number() });
    const issues = mappedIssues(schema, { first: 1, extraOne: true, extraTwo: true, last: 'x' });
    expect(issues.map((issue) => [issue.path, issue.code])).toEqual([
      [['first'], 'invalidType'],
      [['last'], 'invalidType'],
      [['extraOne'], 'unknownField'],
      [['extraTwo'], 'unknownField'],
    ]);
  });

  it('keeps numeric path elements as numbers and keys as strings', () => {
    const schema = z.strictObject({ items: z.array(z.strictObject({ label: z.string() })) });
    expect(mappedIssues(schema, { items: [{ label: 'a' }, {}] })).toEqual([
      { path: ['items', 1, 'label'], code: 'required', message: 'This field is required.' },
    ]);
  });

  it('reports a missing nested object once, as required at the object', () => {
    const schema = z.strictObject({ outer: z.strictObject({ inner: z.string() }) });
    expect(mappedIssues(schema, {})).toEqual([expect.objectContaining({ path: ['outer'], code: 'required' })]);
  });

  it('treats a field as present when its parent holds a non-object value', () => {
    const schema = z.strictObject({ outer: z.strictObject({ inner: z.string() }) });
    expect(mappedIssues(schema, { outer: 'text' })).toEqual([expect.objectContaining({ path: ['outer'], code: 'invalidType' })]);
  });
});

describe('expectIssue helper against real issues', () => {
  it('finds an issue among several', () => {
    const input = withField(withField(buildCreativeWork(), 'title', 5), 'workType', 'sculpted');
    expectIssue(parseRecord(input), ['workType'], 'invalidValue');
  });
});
