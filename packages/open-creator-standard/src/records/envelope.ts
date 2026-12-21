import { z } from 'zod';
import { extensionsSchema } from '../common/extensions.js';
import { positiveInteger, timestampSchema, uuidSchema } from '../common/primitives.js';
import { reportIssue } from '../common/refinement.js';
import { multiLineText } from '../common/text.js';
import { SPEC_VERSION_PATTERN } from '../version.js';
import { VISIBILITIES } from '../vocabularies.js';

/** One revision in a record's history. */
export const revisionSchema = z
  .strictObject({
    id: uuidSchema,
    number: positiveInteger(1_000_000_000),
    previousId: uuidSchema.optional(),
  })
  .meta({ id: 'Revision', description: 'The revision of the record this document represents.' });

/** Fields every record carries. Spread into each record schema next to its `recordType` literal. */
export const envelopeShape = {
  specVersion: z.string().regex(SPEC_VERSION_PATTERN, { error: 'Must be a 0.2.x version such as 0.2.0.' }),
  id: uuidSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  originRegistryId: uuidSchema.optional(),
  revision: revisionSchema.optional(),
  visibility: z.enum(VISIBILITIES).optional(),
  privateNotes: multiLineText().optional(),
  extensions: extensionsSchema.optional(),
};

/** Cross-field rule for every record: the last update cannot precede creation (compared as instants). */
export function checkEnvelope(record: { readonly createdAt: string; readonly updatedAt: string }, context: z.RefinementCtx): void {
  if (Date.parse(record.updatedAt) < Date.parse(record.createdAt)) {
    reportIssue(context, { code: 'inconsistent', message: 'updatedAt must not be earlier than createdAt.', path: ['updatedAt'] });
  }
}
