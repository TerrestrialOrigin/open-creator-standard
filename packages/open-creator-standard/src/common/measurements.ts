import { z } from 'zod';
import { DIMENSION_EXTENTS, LENGTH_UNITS, MEASUREMENT_QUALIFIERS, WEIGHT_UNITS } from '../vocabularies.js';
import { anyKeyRequiredJsonSchema, findDuplicateIndexes, reportIssue, requireAnyKey } from './refinement.js';
import { singleLineText, TEXT_LIMITS } from './text.js';

export const MAX_LENGTH_VALUE = 100_000;
export const MAX_WEIGHT_VALUE = 1_000_000;

const lengthValueSchema = z.number().positive().max(MAX_LENGTH_VALUE);

export const weightSchema = z
  .strictObject({
    value: z.number().positive().max(MAX_WEIGHT_VALUE),
    unit: z.enum(WEIGHT_UNITS),
  })
  .meta({ id: 'Weight', description: 'A weight with its unit.' });

const MEASURED_KEYS = ['height', 'width', 'depth', 'diameter', 'weight'] as const;


/** The size of one aspect of an object (overall, framed, image, sheet…), height × width × depth in one unit. */
export const measurementSetSchema = z
  .strictObject({
    extent: z.enum(DIMENSION_EXTENTS),
    unit: z.enum(LENGTH_UNITS),
    qualifier: z.enum(MEASUREMENT_QUALIFIERS).optional(),
    height: lengthValueSchema.optional(),
    width: lengthValueSchema.optional(),
    depth: lengthValueSchema.optional(),
    diameter: lengthValueSchema.optional(),
    weight: weightSchema.optional(),
  })
  .superRefine(requireAnyKey(MEASURED_KEYS, 'Give at least one of height, width, depth, diameter or weight.'))
  .meta({ id: 'MeasurementSet', description: 'Measurements of one extent of an object.', ...anyKeyRequiredJsonSchema(MEASURED_KEYS) });

/** Dimensions of an object: a display string as printed on a label, and/or measured sets. */
export const dimensionsSchema = z
  .strictObject({
    display: singleLineText(TEXT_LIMITS.statement).optional(),
    sets: z
      .array(measurementSetSchema)
      .min(1)
      .max(DIMENSION_EXTENTS.length)
      .superRefine((sets, context) => {
        for (const index of findDuplicateIndexes(sets, (set) => set.extent)) {
          reportIssue(context, { code: 'duplicate', message: 'Each extent may appear only once.', path: [index, 'extent'] });
        }
      })
      .optional(),
  })
  .superRefine(requireAnyKey(['display', 'sets'], 'Give a display string, measured sets, or both.'))
  .meta({ id: 'Dimensions', description: 'Dimensions of an object.', minProperties: 1 });

const PACKAGE_KEYS = ['height', 'width', 'depth', 'weight'] as const;

/** The packed size and weight used for shipping, separate from the artwork's own dimensions. */
export const packageDimensionsSchema = z
  .strictObject({
    unit: z.enum(LENGTH_UNITS),
    height: lengthValueSchema.optional(),
    width: lengthValueSchema.optional(),
    depth: lengthValueSchema.optional(),
    weight: weightSchema.optional(),
  })
  .superRefine(requireAnyKey(PACKAGE_KEYS, 'Give at least one of height, width, depth or weight.'))
  .meta({ id: 'PackageDimensions', description: 'Packed size and weight for shipping.', ...anyKeyRequiredJsonSchema(PACKAGE_KEYS) });
