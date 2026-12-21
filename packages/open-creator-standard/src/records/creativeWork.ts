import { z } from 'zod';
import { identifierListSchema } from '../common/identifiers.js';
import { imageListSchema } from '../common/images.js';
import { languageTagSchema } from '../common/primitives.js';
import { recordReferenceSchema } from '../common/references.js';
import { requireAnyKey } from '../common/refinement.js';
import { multiLineText, singleLineText, TEXT_LIMITS, uniqueTextList } from '../common/text.js';
import { nameUriSchema } from '../common/uri.js';
import { edtfSchema } from '../edtf/edtfSchema.js';
import {
  ALTERNATE_TITLE_TYPES,
  ATTRIBUTION_QUALIFIERS,
  CREATION_STATUSES,
  CREATOR_ROLES,
  WORK_TYPES,
} from '../vocabularies.js';
import { checkEnvelope, envelopeShape } from './envelope.js';

export const MAX_CREATORS_PER_WORK = 50;
export const MAX_ALTERNATE_TITLES = 20;
export const MAX_COLORS = 20;

export const alternateTitleSchema = z
  .strictObject({
    title: singleLineText(TEXT_LIMITS.title),
    type: z.enum(ALTERNATE_TITLE_TYPES).optional(),
    language: languageTagSchema.optional(),
  })
  .meta({ id: 'AlternateTitle', description: 'Another title the work is or was known by.' });

/** One creator credited on a work, as credited, optionally linked to a creator record. */
export const workCreatorSchema = z
  .strictObject({
    name: singleLineText(),
    creatorRef: recordReferenceSchema.optional(),
    role: z.enum(CREATOR_ROLES).optional(),
    attribution: z.enum(ATTRIBUTION_QUALIFIERS).optional(),
    extent: singleLineText().optional(),
  })
  .meta({ id: 'WorkCreator', description: 'A creator credited on a work.' });

const CREATION_KEYS = ['date', 'display', 'place', 'status'] as const;

export const creationSchema = z
  .strictObject({
    date: edtfSchema.optional(),
    display: singleLineText(TEXT_LIMITS.statement).optional(),
    place: singleLineText().optional(),
    status: z.enum(CREATION_STATUSES).optional(),
  })
  .superRefine(requireAnyKey(CREATION_KEYS, 'Give at least one of date, display, place or status.'))
  .meta({ id: 'Creation', description: 'When, where and how far the work was made.', minProperties: 1 });

export const seriesSchema = z
  .strictObject({
    name: singleLineText(),
    position: singleLineText().optional(),
  })
  .meta({ id: 'Series', description: 'The series the work belongs to.' });

export const licenseSchema = z
  .strictObject({
    uri: nameUriSchema,
    label: singleLineText().optional(),
  })
  .meta({ id: 'License', description: 'A license or rights statement identified by URI.' });

const RIGHTS_KEYS = ['copyrightNotice', 'copyrightHolder', 'license'] as const;

export const rightsSchema = z
  .strictObject({
    copyrightNotice: singleLineText(TEXT_LIMITS.statement).optional(),
    copyrightHolder: singleLineText().optional(),
    license: licenseSchema.optional(),
  })
  .superRefine(requireAnyKey(RIGHTS_KEYS, 'Give at least one of copyrightNotice, copyrightHolder or license.'))
  .meta({ id: 'Rights', description: 'Copyright and licensing of the work.', minProperties: 1 });

/** The intellectual creation, independent of any physical object that embodies it. */
export const creativeWorkSchema = z
  .strictObject({
    ...envelopeShape,
    recordType: z.literal('creativeWork'),
    title: singleLineText(TEXT_LIMITS.title),
    alternateTitles: z.array(alternateTitleSchema).min(1).max(MAX_ALTERNATE_TITLES).optional(),
    creators: z.array(workCreatorSchema).min(1).max(MAX_CREATORS_PER_WORK),
    creatorDisplay: singleLineText(TEXT_LIMITS.statement).optional(),
    workType: z.enum(WORK_TYPES).optional(),
    workTypeLabel: singleLineText().optional(),
    creation: creationSchema.optional(),
    description: multiLineText().optional(),
    subjects: uniqueTextList().optional(),
    styles: uniqueTextList().optional(),
    keywords: uniqueTextList().optional(),
    colors: uniqueTextList(MAX_COLORS).optional(),
    series: seriesSchema.optional(),
    identifiers: identifierListSchema.optional(),
    rights: rightsSchema.optional(),
    images: imageListSchema.optional(),
  })
  .superRefine(checkEnvelope);

export type CreativeWork = z.output<typeof creativeWorkSchema>;
