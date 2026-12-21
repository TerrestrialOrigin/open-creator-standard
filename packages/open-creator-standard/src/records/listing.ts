import { z } from 'zod';
import { identifierListSchema } from '../common/identifiers.js';
import { packageDimensionsSchema } from '../common/measurements.js';
import { moneySchema } from '../common/money.js';
import { partySchema, recordReferenceSchema } from '../common/references.js';
import { findDuplicateIndexes, reportIssue, requireAnyKey } from '../common/refinement.js';
import { singleLineText } from '../common/text.js';
import { httpsUrlSchema } from '../common/uri.js';
import { LISTING_STATUSES, PACKAGING_TYPES, PRICE_DISPLAYS, SELLER_ROLES } from '../vocabularies.js';
import { checkEnvelope, envelopeShape } from './envelope.js';

export const MAX_PURCHASE_LINKS = 20;

export const purchaseLinkSchema = z
  .strictObject({
    platform: singleLineText(100),
    url: httpsUrlSchema,
    label: singleLineText().optional(),
  })
  .meta({ id: 'PurchaseLink', description: 'Where the object can be bought, e.g. an Etsy or eBay listing.' });

const SHIPPING_KEYS = ['package', 'packaging'] as const;

export const shippingSchema = z
  .strictObject({
    package: packageDimensionsSchema.optional(),
    packaging: z.enum(PACKAGING_TYPES).optional(),
  })
  .superRefine(requireAnyKey(SHIPPING_KEYS, 'Give package dimensions, a packaging type, or both.'))
  .meta({ id: 'Shipping', description: 'How the object is packed for shipping.', minProperties: 1 });

const purchaseLinkListSchema = z
  .array(purchaseLinkSchema)
  .min(1)
  .max(MAX_PURCHASE_LINKS)
  .superRefine((links, context) => {
    for (const index of findDuplicateIndexes(links, (link) => link.url)) {
      reportIssue(context, { code: 'duplicate', message: 'Each purchase link URL may appear only once.', path: [index, 'url'] });
    }
  });

/**
 * One seller's offer of one object: availability, asking price, purchase links and the seller's own SKUs.
 * A gallery creates its own listing for an artist's object instead of editing the artist's records.
 */
export const listingSchema = z
  .strictObject({
    ...envelopeShape,
    recordType: z.literal('listing'),
    objectRef: recordReferenceSchema,
    status: z.enum(LISTING_STATUSES),
    seller: partySchema.optional(),
    sellerRole: z.enum(SELLER_ROLES).optional(),
    price: moneySchema.optional(),
    priceDisplay: z.enum(PRICE_DISPLAYS).optional(),
    priceIncludesTax: z.boolean().optional(),
    identifiers: identifierListSchema.optional(),
    purchaseLinks: purchaseLinkListSchema.optional(),
    shipping: shippingSchema.optional(),
  })
  .superRefine(checkEnvelope);

export type Listing = z.output<typeof listingSchema>;
