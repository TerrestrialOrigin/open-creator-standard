import { z } from 'zod';
import { identifierListSchema } from '../common/identifiers.js';
import { reportIssue } from '../common/refinement.js';
import { multiLineText, singleLineText, uniqueTextList } from '../common/text.js';
import { httpsUrlSchema } from '../common/uri.js';
import { edtfSchema } from '../edtf/edtfSchema.js';
import { parseEdtf, edtfBounds } from '../edtf/parseEdtf.js';
import { CREATOR_KINDS } from '../vocabularies.js';
import { checkEnvelope, envelopeShape } from './envelope.js';

export const MAX_LINKS = 20;

/** A labelled https link, such as a social profile. */
export const linkSchema = z
  .strictObject({
    url: httpsUrlSchema,
    label: singleLineText().optional(),
  })
  .meta({ id: 'Link', description: 'A labelled https link.' });

function latestDay(text: string): string | null {
  const parsed = parseEdtf(text);
  return parsed.ok ? edtfBounds(parsed.value).latest : null;
}

function earliestDay(text: string): string | null {
  const parsed = parseEdtf(text);
  return parsed.ok ? edtfBounds(parsed.value).earliest : null;
}

function checkLifeDates(creator: { readonly birthDate?: string | undefined; readonly deathDate?: string | undefined }, context: z.RefinementCtx): void {
  if (creator.birthDate === undefined || creator.deathDate === undefined) {
    return;
  }
  const birthEarliest = earliestDay(creator.birthDate);
  const deathLatest = latestDay(creator.deathDate);
  if (birthEarliest !== null && deathLatest !== null && deathLatest < birthEarliest) {
    reportIssue(context, { code: 'inconsistent', message: 'deathDate must not be earlier than birthDate.', path: ['deathDate'] });
  }
}

/**
 * A person, organization or collective that creates, sells or holds works. Contact details, addresses, tax and
 * payment data are deliberately not part of the standard: apps keep those privately.
 */
export const creatorSchema = z
  .strictObject({
    ...envelopeShape,
    recordType: z.literal('creator'),
    name: singleLineText(),
    sortName: singleLineText().optional(),
    alternateNames: uniqueTextList().optional(),
    kind: z.enum(CREATOR_KINDS).optional(),
    birthDate: edtfSchema.optional(),
    deathDate: edtfSchema.optional(),
    nationality: singleLineText().optional(),
    basedIn: singleLineText().optional(),
    biography: multiLineText().optional(),
    websiteUrl: httpsUrlSchema.optional(),
    links: z.array(linkSchema).min(1).max(MAX_LINKS).optional(),
    identifiers: identifierListSchema.optional(),
  })
  .superRefine(checkEnvelope)
  .superRefine(checkLifeDates);

export type Creator = z.output<typeof creatorSchema>;
