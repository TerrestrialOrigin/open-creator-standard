import { buildJsonSchemas, serializeJsonSchema } from '../../src/jsonSchema/buildJsonSchemas.js';
import type { SchemaDirectory } from './schemaDirectory.js';

/** Committed schema directory, relative to the package root. */
export const SCHEMA_DIRECTORY = 'schema/0.2';

export interface SchemaDrift {
  /** Generated files whose committed copy differs. */
  readonly changed: readonly string[];
  /** Generated files with no committed copy. */
  readonly missing: readonly string[];
  /** Committed `.json` files that are no longer generated. */
  readonly unexpected: readonly string[];
}

/** The files the schema directory should contain, keyed by name, as committed text. */
export function expectedSchemaTexts(): Map<string, string> {
  return new Map(buildJsonSchemas().map((file) => [file.fileName, serializeJsonSchema(file)]));
}

/** Compares a fresh in-memory generation with the committed files. */
export function findSchemaDrift(directory: SchemaDirectory): SchemaDrift {
  const expected = expectedSchemaTexts();
  const changed: string[] = [];
  const missing: string[] = [];
  for (const [fileName, text] of expected) {
    const committed = directory.read(fileName);
    if (committed === null) {
      missing.push(fileName);
    } else if (committed !== text) {
      changed.push(fileName);
    }
  }
  const unexpected = directory.listJsonFiles().filter((fileName) => !expected.has(fileName));
  return { changed, missing, unexpected };
}

export function hasDrift(drift: SchemaDrift): boolean {
  return drift.changed.length + drift.missing.length + drift.unexpected.length > 0;
}

/** Human-readable drift report naming every affected file. */
export function describeDrift(drift: SchemaDrift): string {
  const lines = [
    ...drift.changed.map((fileName) => `  changed:    ${fileName}`),
    ...drift.missing.map((fileName) => `  missing:    ${fileName}`),
    ...drift.unexpected.map((fileName) => `  unexpected: ${fileName}`),
  ];
  return lines.join('\n');
}

/** Writes every generated file and removes committed files that are no longer generated. Returns the files written. */
export function writeSchemas(directory: SchemaDirectory): string[] {
  const expected = expectedSchemaTexts();
  for (const fileName of directory.listJsonFiles().filter((name) => !expected.has(name))) {
    directory.remove(fileName);
  }
  for (const [fileName, text] of expected) {
    directory.write(fileName, text);
  }
  return [...expected.keys()];
}
