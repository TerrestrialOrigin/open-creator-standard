import { z } from 'zod';
import { IMAGE_ROLES, VISIBILITIES } from '../vocabularies.js';
import { positiveInteger, sha256Schema, timestampSchema, uuidSchema } from './primitives.js';
import { findDuplicateIndexes, reportIssue } from './refinement.js';
import { singleLineText, TEXT_LIMITS } from './text.js';
import { assetLocationSchema } from './uri.js';

export const MAX_IMAGES = 100;
const MAX_PIXELS_PER_SIDE = 1_000_000;

/** A photograph or other image of a work or object. Private unless `visibility` is `public`. */
export const imageSchema = z
  .strictObject({
    id: uuidSchema,
    uri: assetLocationSchema,
    role: z.enum(IMAGE_ROLES).optional(),
    isPrimary: z.boolean().optional(),
    mediaType: z
      .string()
      .regex(/^image\/[a-z0-9][a-z0-9.+-]{0,62}$/, { error: 'Must be an image media type such as image/jpeg.' })
      .optional(),
    sha256: sha256Schema.optional(),
    widthPx: positiveInteger(MAX_PIXELS_PER_SIDE).optional(),
    heightPx: positiveInteger(MAX_PIXELS_PER_SIDE).optional(),
    capturedAt: timestampSchema.optional(),
    caption: singleLineText(TEXT_LIMITS.statement).optional(),
    altText: singleLineText(TEXT_LIMITS.statement).optional(),
    credit: singleLineText().optional(),
    visibility: z.enum(VISIBILITIES).optional(),
  })
  .meta({ id: 'Image', description: 'An image file and what it shows.' });

export type ImageValue = z.output<typeof imageSchema>;

function checkImageList(images: readonly ImageValue[], context: z.RefinementCtx): void {
  for (const index of findDuplicateIndexes(images, (image) => image.id)) {
    reportIssue(context, { code: 'duplicate', message: 'Image ids must be unique within the list.', path: [index, 'id'] });
  }
  const primaryIndexes = images.flatMap((image, index) => (image.isPrimary === true ? [index] : []));
  for (const index of primaryIndexes.slice(1)) {
    reportIssue(context, { code: 'duplicate', message: 'Only one image may be primary.', path: [index, 'isPrimary'] });
  }
}

/** A list of images with unique ids and at most one primary image. */
export const imageListSchema = z.array(imageSchema).min(1).max(MAX_IMAGES).superRefine(checkImageList);
