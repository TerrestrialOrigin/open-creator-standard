import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The directory that holds the committed JSON Schema files, behind a seam so drift logic can be tested with a fake. */
export interface SchemaDirectory {
  /** Names of the `.json` files currently in the directory. */
  listJsonFiles(): string[];
  /** The file's text, or null when it does not exist. */
  read(fileName: string): string | null;
  write(fileName: string, text: string): void;
  remove(fileName: string): void;
}

function isMissingFileError(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

/** A schema directory on the local filesystem. */
export function nodeSchemaDirectory(directoryPath: string): SchemaDirectory {
  return {
    listJsonFiles: () => {
      try {
        return readdirSync(directoryPath).filter((name) => name.endsWith('.json')).sort();
      } catch (error) {
        if (isMissingFileError(error)) {
          return [];
        }
        throw error;
      }
    },
    read: (fileName) => {
      try {
        return readFileSync(join(directoryPath, fileName), 'utf8');
      } catch (error) {
        if (isMissingFileError(error)) {
          return null;
        }
        throw error;
      }
    },
    write: (fileName, text) => {
      mkdirSync(directoryPath, { recursive: true });
      writeFileSync(join(directoryPath, fileName), text, 'utf8');
    },
    remove: (fileName) => {
      rmSync(join(directoryPath, fileName));
    },
  };
}
