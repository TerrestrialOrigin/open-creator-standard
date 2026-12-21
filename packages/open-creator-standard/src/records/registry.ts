import { z } from 'zod';
import { recordReferenceSchema } from '../common/references.js';
import { findDuplicateIndexes, reportIssue } from '../common/refinement.js';
import { multiLineText, singleLineText } from '../common/text.js';
import { httpsUrlSchema } from '../common/uri.js';
import { REGISTRY_LOCATION_ROLES } from '../vocabularies.js';
import { checkEnvelope, envelopeShape } from './envelope.js';

export const MAX_REGISTRY_LOCATIONS = 10;

export const registryLocationSchema = z
  .strictObject({
    url: httpsUrlSchema,
    role: z.enum(REGISTRY_LOCATION_ROLES),
  })
  .meta({ id: 'RegistryLocation', description: 'Where a registry is published.' });

type RegistryLocation = z.output<typeof registryLocationSchema>;

function checkLocations(locations: readonly RegistryLocation[], context: z.RefinementCtx): void {
  for (const index of findDuplicateIndexes(locations, (location) => location.url)) {
    reportIssue(context, { code: 'duplicate', message: 'Each location URL may appear only once.', path: [index, 'url'] });
  }
  const canonicalIndexes = locations.flatMap((location, index) => (location.role === 'canonical' ? [index] : []));
  for (const index of canonicalIndexes.slice(1)) {
    reportIssue(context, { code: 'duplicate', message: 'Only one location may be canonical.', path: [index, 'role'] });
  }
}

/** A collection of records kept by one owner: an artist's registry, a gallery's inventory, a collector's catalogue. */
export const registrySchema = z
  .strictObject({
    ...envelopeShape,
    recordType: z.literal('registry'),
    name: singleLineText(),
    description: multiLineText().optional(),
    ownerRef: recordReferenceSchema.optional(),
    locations: z.array(registryLocationSchema).min(1).max(MAX_REGISTRY_LOCATIONS).superRefine(checkLocations).optional(),
  })
  .superRefine(checkEnvelope);

export type Registry = z.output<typeof registrySchema>;
