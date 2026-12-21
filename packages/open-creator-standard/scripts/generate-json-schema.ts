/** Regenerates `schema/0.2/` from the reference schemas. Run with `npm run generate:schema`. */
import { fileURLToPath } from 'node:url';
import { nodeSchemaDirectory } from './lib/schemaDirectory.js';
import { SCHEMA_DIRECTORY, writeSchemas } from './lib/schemaDrift.js';

const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const written = writeSchemas(nodeSchemaDirectory(`${packageRoot}${SCHEMA_DIRECTORY}`));
console.log(`Wrote ${written.length} schema files to ${SCHEMA_DIRECTORY}:\n${written.map((name) => `  ${name}`).join('\n')}`);
