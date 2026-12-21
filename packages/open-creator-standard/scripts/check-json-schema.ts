/**
 * Fails (exit code 1) when the committed JSON Schema files differ from a fresh generation.
 * Run with `npm run check:schema`. An optional argument names another directory to check (used by tests).
 */
import { fileURLToPath } from 'node:url';
import { nodeSchemaDirectory } from './lib/schemaDirectory.js';
import { describeDrift, findSchemaDrift, hasDrift, SCHEMA_DIRECTORY } from './lib/schemaDrift.js';

const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const directoryPath = process.argv[2] ?? `${packageRoot}${SCHEMA_DIRECTORY}`;
const drift = findSchemaDrift(nodeSchemaDirectory(directoryPath));
if (hasDrift(drift)) {
  console.error(`The JSON Schema files in ${directoryPath} are out of date:\n${describeDrift(drift)}\nRun: npm run generate:schema`);
  process.exitCode = 1;
} else {
  console.log(`JSON Schema files in ${directoryPath} match the reference schemas.`);
}
