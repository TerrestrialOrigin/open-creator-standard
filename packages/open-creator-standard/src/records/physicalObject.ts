import { z } from 'zod';
import { identifierListSchema } from '../common/identifiers.js';
import { imageListSchema } from '../common/images.js';
import { dimensionsSchema } from '../common/measurements.js';
import { positiveInteger } from '../common/primitives.js';
import { recordReferenceSchema } from '../common/references.js';
import { reportIssue, requireAnyKey } from '../common/refinement.js';
import { multiLineText, singleLineText, TEXT_LIMITS, uniqueTextList } from '../common/text.js';
import { edtfSchema } from '../edtf/edtfSchema.js';
import {
  CONDITION_GRADES,
  EDITION_COPY_TYPES,
  EDITION_TYPES,
  INSCRIPTION_TYPES,
  ORIGINALITIES,
  PHYSICAL_STATES,
} from '../vocabularies.js';
import { checkEnvelope, envelopeShape } from './envelope.js';

export const MAX_EDITION_NUMBER = 1_000_000;
export const MAX_INSCRIPTIONS = 50;

type EditionShape = z.output<typeof editionShapeSchema>;

const editionShapeSchema = z.strictObject({
  type: z.enum(EDITION_TYPES),
  size: positiveInteger(MAX_EDITION_NUMBER).optional(),
  proofCount: positiveInteger(MAX_EDITION_NUMBER).optional(),
  copyType: z.enum(EDITION_COPY_TYPES).optional(),
  copyNumber: positiveInteger(MAX_EDITION_NUMBER).optional(),
  display: singleLineText().optional(),
});

function checkEdition(edition: EditionShape, context: z.RefinementCtx): void {
  const numberedFields = (['size', 'proofCount', 'copyNumber'] as const).filter((field) => edition[field] !== undefined);
  if (edition.type === 'unique' && numberedFields.length > 0) {
    reportIssue(context, {
      code: 'inconsistent',
      message: `A unique work has no edition numbers; remove ${numberedFields.join(', ')}.`,
      path: [numberedFields[0] ?? 'type'],
    });
  }
  const isStandardCopy = edition.copyType === undefined || edition.copyType === 'standard';
  if (isStandardCopy && edition.copyNumber !== undefined && edition.size !== undefined && edition.copyNumber > edition.size) {
    reportIssue(context, { code: 'inconsistent', message: 'copyNumber must not exceed the edition size.', path: ['copyNumber'] });
  }
}

/** Edition information for one copy: "unique", "12/50", "AP 2/5". Proofs are not counted in `size`. */
export const editionSchema = editionShapeSchema
  .superRefine(checkEdition)
  .meta({ id: 'Edition', description: 'Edition type and numbering of this copy.' });

export const framingSchema = z
  .strictObject({
    framed: z.boolean(),
    description: singleLineText(TEXT_LIMITS.statement).optional(),
    readyToHang: z.boolean().optional(),
  })
  .meta({ id: 'Framing', description: 'Whether and how the object is framed.' });

export const inscriptionSchema = z
  .strictObject({
    type: z.enum(INSCRIPTION_TYPES),
    position: singleLineText().optional(),
    text: multiLineText(TEXT_LIMITS.statement).optional(),
    description: multiLineText(TEXT_LIMITS.statement).optional(),
  })
  .meta({ id: 'Inscription', description: 'A signature, date, label or other mark on the object.' });

const CONDITION_KEYS = ['grade', 'notes', 'assessedOn', 'assessedBy'] as const;

export const conditionSchema = z
  .strictObject({
    grade: z.enum(CONDITION_GRADES).optional(),
    notes: multiLineText().optional(),
    assessedOn: edtfSchema.optional(),
    assessedBy: singleLineText().optional(),
  })
  .superRefine(requireAnyKey(CONDITION_KEYS, 'Give at least one of grade, notes, assessedOn or assessedBy.'))
  .meta({ id: 'Condition', description: 'The physical condition of the object.', minProperties: 1 });

const LOCATION_KEYS = ['name', 'subLocation'] as const;

export const locationSchema = z
  .strictObject({
    name: singleLineText().optional(),
    subLocation: singleLineText().optional(),
  })
  .superRefine(requireAnyKey(LOCATION_KEYS, 'Give a name, a subLocation, or both.'))
  .meta({ id: 'Location', description: 'Where the object is kept. Never public.', minProperties: 1 });

/** One physical object embodying a creative work: the painting itself, or one copy of an edition. */
export const physicalObjectSchema = z
  .strictObject({
    ...envelopeShape,
    recordType: z.literal('physicalObject'),
    workRef: recordReferenceSchema,
    originality: z.enum(ORIGINALITIES).optional(),
    edition: editionSchema.optional(),
    medium: singleLineText(TEXT_LIMITS.statement).optional(),
    materials: uniqueTextList().optional(),
    support: singleLineText().optional(),
    techniques: uniqueTextList().optional(),
    dimensions: dimensionsSchema.optional(),
    framing: framingSchema.optional(),
    inscriptions: z.array(inscriptionSchema).min(1).max(MAX_INSCRIPTIONS).optional(),
    condition: conditionSchema.optional(),
    physicalState: z.enum(PHYSICAL_STATES).optional(),
    provenance: multiLineText().optional(),
    exhibitionHistory: multiLineText().optional(),
    literature: multiLineText().optional(),
    location: locationSchema.optional(),
    identifiers: identifierListSchema.optional(),
    images: imageListSchema.optional(),
  })
  .superRefine(checkEnvelope);

export type PhysicalObject = z.output<typeof physicalObjectSchema>;
