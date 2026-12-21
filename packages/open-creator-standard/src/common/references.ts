import { z } from 'zod';
import { uuidSchema } from './primitives.js';
import { requireAnyKey } from './refinement.js';
import { singleLineText } from './text.js';
import { httpsUrlSchema } from './uri.js';

/**
 * A pointer to another record. Without `registryId` the target is in the same registry;
 * with it, the target lives in another registry and `url` is only a hint where to find it.
 */
export const recordReferenceSchema = z
  .strictObject({
    id: uuidSchema,
    registryId: uuidSchema.optional(),
    url: httpsUrlSchema.optional(),
  })
  .meta({ id: 'RecordReference', description: 'A reference to a record, possibly in another registry.' });

/** A person or organization named directly and/or by reference to a creator record. */
export const partySchema = z
  .strictObject({
    name: singleLineText().optional(),
    creatorRef: recordReferenceSchema.optional(),
  })
  .superRefine(requireAnyKey(['name', 'creatorRef'], 'Give a name, a creatorRef, or both.'))
  // minProperties expresses the same rule in the generated JSON Schema: the object has only these two keys.
  .meta({ id: 'Party', description: 'A person or organization: a name, a reference to a creator record, or both.', minProperties: 1 });
