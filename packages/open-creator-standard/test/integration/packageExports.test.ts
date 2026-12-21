/**
 * The BUILT package, imported by name through its `exports` map (the workspace link resolves to `dist/`), exactly as
 * an app would import it. Run `npm run build` first. No mocks: the factory uses its real id generator and clock.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  checkReferences,
  createRecord,
  formatSku,
  parseRecord,
  parseRecordJson,
  SPEC_VERSION,
  toPublicRecord,
  UUID_PATTERN,
} from '@terrestrialorigin/open-creator-standard';
import {
  ANY_RECORD_SCHEMA_FILE,
  EXAMPLES_DIRECTORY,
  expectParsed,
  expectPublic,
  expectRejected,
  readJsonFile,
  SCHEMA_DIRECTORY,
} from './support/conformanceSupport.js';

const PACKAGE_NAME = '@terrestrialorigin/open-creator-standard';
const requireFromHere = createRequire(import.meta.url);

function exampleRecord(fileName: string) {
  return expectParsed(fileName, parseRecord(readJsonFile(join(EXAMPLES_DIRECTORY, fileName))));
}

/** The error code Node reports when a specifier cannot be resolved, or `resolved` when it can. */
function resolutionOutcome(specifier: string): unknown {
  try {
    requireFromHere.resolve(specifier);
    return 'resolved';
  } catch (error) {
    return error instanceof Error && 'code' in error ? error.code : error;
  }
}

describe('the built package, imported by name', () => {
  it('exports SPEC_VERSION 0.2.0, the version in its package.json', () => {
    const packageJson = readJsonFile(requireFromHere.resolve(`${PACKAGE_NAME}/package.json`));
    expect(SPEC_VERSION).toBe('0.2.0');
    expect(packageJson).toMatchObject({ name: PACKAGE_NAME, version: SPEC_VERSION });
  });

  it('parseRecord accepts a valid record and reports issues for invalid input', () => {
    const creator = exampleRecord('artist-creator.json');
    expect(creator).toMatchObject({ recordType: 'creator', name: 'Jessamy Sloane' });
    const issues = expectRejected('a number', parseRecord(42));
    expect(issues).toEqual([expect.objectContaining({ path: [], code: 'invalidType' })]);
  });

  it('parseRecordJson parses record text and refuses malformed or oversized text', () => {
    const text = readFileSync(join(EXAMPLES_DIRECTORY, 'artist-show-listing.json'), 'utf8');
    expect(expectParsed('listing text', parseRecordJson(text))).toMatchObject({ recordType: 'listing' });
    expect(expectRejected('truncated text', parseRecordJson('{"specVersion":'))).toEqual([
      expect.objectContaining({ code: 'invalidJson' }),
    ]);
    expect(expectRejected('oversized text', parseRecordJson(text, { maxBytes: 64 }))).toEqual([
      expect.objectContaining({ code: 'tooLarge' }),
    ]);
  });

  it('toPublicRecord keeps a public listing price behind the prices opt-in and private records private', () => {
    const listing = exampleRecord('artist-show-listing.json');
    expect(Object.keys(expectPublic('listing, no options', toPublicRecord(listing)))).not.toContain('price');
    const withPrices = expectPublic('listing, prices', toPublicRecord(listing, { include: { prices: true } }));
    expect(withPrices).toMatchObject({ price: { amount: '450.00', currency: 'USD' } });
    expect(toPublicRecord(exampleRecord('artist-sale-transfer.json'))).toEqual({ kind: 'notPublic' });
  });

  it('formatSku builds a checkout-safe SKU and rejects look-alike prefix letters', () => {
    expect(formatSku({ prefix: 'JS', serial: 427 })).toEqual({ ok: true, sku: 'JS00004275' });
    expect(formatSku({ prefix: 'IO', serial: 427 })).toMatchObject({ ok: false, reason: 'invalidPrefix' });
  });

  it('createRecord fills the envelope with the default id generator and clock', () => {
    const before = Date.now();
    const creator = expectParsed('created creator', createRecord<'creator'>({ recordType: 'creator', name: 'Jane Smith' }));
    const after = Date.now();
    expect(creator).toMatchObject({ specVersion: SPEC_VERSION, recordType: 'creator', name: 'Jane Smith' });
    expect(creator.id).toMatch(UUID_PATTERN);
    expect(creator.updatedAt).toBe(creator.createdAt);
    expect(Date.parse(creator.createdAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(creator.createdAt)).toBeLessThanOrEqual(after);
  });

  it('checkReferences resolves references inside a set and reports a dangling one', () => {
    const work = exampleRecord('minimal-creative-work.json');
    const object = exampleRecord('minimal-physical-object.json');
    expect(checkReferences([work, object])).toEqual([]);
    expect(checkReferences([object])).toEqual([
      expect.objectContaining({ recordId: object.id, path: ['workRef'], code: 'danglingReference' }),
    ]);
  });
});

describe('the exports map', () => {
  it('resolves the committed record JSON Schema by package name', () => {
    const resolvedPath = requireFromHere.resolve(`${PACKAGE_NAME}/schema/0.2/${ANY_RECORD_SCHEMA_FILE}`);
    expect(resolvedPath).toBe(join(SCHEMA_DIRECTORY, ANY_RECORD_SCHEMA_FILE));
    expect(readJsonFile(resolvedPath)).toMatchObject({ $id: 'urn:open-creator-standard:0.2:record' });
  });

  it('does not expose files outside the map, such as the TypeScript source', () => {
    expect(resolutionOutcome(`${PACKAGE_NAME}/src/index.ts`)).toBe('ERR_PACKAGE_PATH_NOT_EXPORTED');
  });
});
