/**
 * Unit tests of the drift logic: changed, missing and unexpected files are detected and named. The filesystem seam
 * (`SchemaDirectory`) is replaced by an in-memory fake, which makes this a unit test; the generation and comparison
 * under test are real. The same check against the real filesystem and the real script is in
 * `test/integration/schemaDrift.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { isJsonObject } from '../../test/integration/support/conformanceSupport.js';
import type { SchemaDirectory } from './schemaDirectory.js';
import { describeDrift, expectedSchemaTexts, findSchemaDrift, hasDrift, writeSchemas } from './schemaDrift.js';

const NO_DRIFT = { changed: [], missing: [], unexpected: [] };

/** A schema directory held in memory, for drift scenarios that must not touch the committed files. */
function inMemorySchemaDirectory(initialFiles: ReadonlyMap<string, string>): SchemaDirectory {
  const files = new Map(initialFiles);
  return {
    listJsonFiles: () => [...files.keys()].filter((fileName) => fileName.endsWith('.json')).sort(),
    read: (fileName) => files.get(fileName) ?? null,
    write: (fileName, text) => {
      files.set(fileName, text);
    },
    remove: (fileName) => {
      files.delete(fileName);
    },
  };
}

/** The generated files with one file's text replaced, removed or one extra file added. */
function generatedFilesWith(change: { readonly set?: readonly [string, string]; readonly remove?: string }): Map<string, string> {
  const files = expectedSchemaTexts();
  if (change.remove !== undefined) {
    files.delete(change.remove);
  }
  if (change.set !== undefined) {
    files.set(...change.set);
  }
  return files;
}

/** A schema file's text as it was generated before `property` existed: the same schema without that property. */
function generatedBeforePropertyExisted(fileName: string, property: string): string {
  const schema: unknown = JSON.parse(expectedSchemaTexts().get(fileName) ?? 'null');
  if (!isJsonObject(schema) || !isJsonObject(schema.properties) || !(property in schema.properties)) {
    throw new Error(`${fileName} has no property ${property} to remove.`);
  }
  const olderProperties = Object.fromEntries(Object.entries(schema.properties).filter(([name]) => name !== property));
  return `${JSON.stringify({ ...schema, properties: olderProperties }, null, 2)}\n`;
}

describe('findSchemaDrift and describeDrift', () => {
  it('find no drift in a directory holding exactly the generated files', () => {
    const drift = findSchemaDrift(inMemorySchemaDirectory(expectedSchemaTexts()));
    expect(drift).toEqual(NO_DRIFT);
    expect(hasDrift(drift)).toBe(false);
    expect(describeDrift(drift)).toBe('');
  });

  it('report and name a file committed before a field was added to its record schema', () => {
    const staleText = generatedBeforePropertyExisted('creator.schema.json', 'nationality');
    const drift = findSchemaDrift(inMemorySchemaDirectory(generatedFilesWith({ set: ['creator.schema.json', staleText] })));
    expect(drift).toEqual({ ...NO_DRIFT, changed: ['creator.schema.json'] });
    expect(hasDrift(drift)).toBe(true);
    expect(describeDrift(drift)).toMatch(/changed:\s+creator\.schema\.json/);
  });

  it('report and name a generated file with no committed copy', () => {
    const drift = findSchemaDrift(inMemorySchemaDirectory(generatedFilesWith({ remove: 'listing.schema.json' })));
    expect(drift).toEqual({ ...NO_DRIFT, missing: ['listing.schema.json'] });
    expect(hasDrift(drift)).toBe(true);
    expect(describeDrift(drift)).toMatch(/missing:\s+listing\.schema\.json/);
  });

  it('report and name a committed file that is no longer generated', () => {
    const drift = findSchemaDrift(inMemorySchemaDirectory(generatedFilesWith({ set: ['artwork.schema.json', '{}\n'] })));
    expect(drift).toEqual({ ...NO_DRIFT, unexpected: ['artwork.schema.json'] });
    expect(hasDrift(drift)).toBe(true);
    expect(describeDrift(drift)).toMatch(/unexpected:\s+artwork\.schema\.json/);
  });
});

describe('writeSchemas', () => {
  it('repairs changed, missing and unexpected files at once', () => {
    const files = generatedFilesWith({ remove: 'listing.schema.json', set: ['artwork.schema.json', '{}\n'] });
    files.set('creator.schema.json', generatedBeforePropertyExisted('creator.schema.json', 'nationality'));
    const directory = inMemorySchemaDirectory(files);
    expect(hasDrift(findSchemaDrift(directory))).toBe(true);
    writeSchemas(directory);
    expect(findSchemaDrift(directory)).toEqual(NO_DRIFT);
  });
});
