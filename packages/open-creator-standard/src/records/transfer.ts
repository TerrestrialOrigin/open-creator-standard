import { z } from 'zod';
import { identifierListSchema } from '../common/identifiers.js';
import { moneySchema } from '../common/money.js';
import { partySchema, recordReferenceSchema } from '../common/references.js';
import { requireAnyKey } from '../common/refinement.js';
import { singleLineText } from '../common/text.js';
import { edtfSchema } from '../edtf/edtfSchema.js';
import { TRANSFER_STATUSES, TRANSFER_TYPES } from '../vocabularies.js';
import { checkEnvelope, envelopeShape } from './envelope.js';

const PRICE_INCLUDES_KEYS = ['shipping', 'tax'] as const;

export const priceIncludesSchema = z
  .strictObject({
    shipping: z.boolean().optional(),
    tax: z.boolean().optional(),
  })
  .superRefine(requireAnyKey(PRICE_INCLUDES_KEYS, 'Say whether the price includes shipping, tax, or both.'))
  .meta({ id: 'PriceIncludes', description: 'What a recorded price includes.', minProperties: 1 });

/**
 * One change of hands of an object: a sale, gift, donation, return… Parties and order references are private:
 * the public projection never includes them.
 */
export const transferSchema = z
  .strictObject({
    ...envelopeShape,
    recordType: z.literal('transfer'),
    objectRef: recordReferenceSchema,
    transferType: z.enum(TRANSFER_TYPES),
    status: z.enum(TRANSFER_STATUSES),
    date: edtfSchema.optional(),
    price: moneySchema.optional(),
    priceIncludes: priceIncludesSchema.optional(),
    channel: singleLineText(100).optional(),
    listingRef: recordReferenceSchema.optional(),
    fromParty: partySchema.optional(),
    toParty: partySchema.optional(),
    identifiers: identifierListSchema.optional(),
  })
  .superRefine(checkEnvelope);

export type Transfer = z.output<typeof transferSchema>;
