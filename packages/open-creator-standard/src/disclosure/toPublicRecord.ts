import type { ImageValue } from '../common/images.js';
import type { OcsRecord } from '../records/recordSchemas.js';
import type { ValidationIssue } from '../validation/issueCodes.js';
import { parseRecord } from '../validation/parseRecord.js';
import { type Disclosure, DISCLOSURE_TABLES, type OptInCategory } from './disclosureTables.js';

export interface PublicRecordOptions {
  /** Opt-in categories to publish. Every category is off unless set to `true`. */
  readonly include?: Readonly<Partial<Record<OptInCategory, boolean>>>;
}

/** The outcome of projecting a record for publication. */
export type PublicProjection<RecordValue extends OcsRecord = OcsRecord> =
  | { readonly kind: 'public'; readonly record: RecordValue }
  | { readonly kind: 'notPublic' }
  | { readonly kind: 'invalid'; readonly issues: readonly ValidationIssue[] };

const HIDDEN_PRICE_DISPLAYS: ReadonlySet<string> = new Set(['onRequest', 'hidden']);
const LISTING_PRICE_FIELDS: ReadonlySet<string> = new Set(['price', 'priceIncludesTax']);
/** Seller roles that are businesses or the creator. An `owner` may be a private collector, so is never named. */
const PUBLISHABLE_SELLER_ROLES: ReadonlySet<string> = new Set(['creator', 'consignee', 'agent']);

function isDisclosed(disclosure: Disclosure, options: PublicRecordOptions): boolean {
  if (disclosure === 'public' || disclosure === 'publicImages') {
    return true;
  }
  return disclosure !== 'private' && options.include?.[disclosure] === true;
}

function publicImages(images: readonly ImageValue[]): ImageValue[] | undefined {
  const kept = images.filter((image) => image.visibility === 'public');
  return kept.length > 0 ? kept : undefined;
}

function disclosureOf(record: OcsRecord, field: string): Disclosure {
  const table: Readonly<Record<string, Disclosure>> = DISCLOSURE_TABLES[record.recordType];
  // A field missing from the table cannot pass type-checking; treating it as private keeps the allowlist safe anyway.
  return table[field] ?? 'private';
}

function projectedValue(disclosure: Disclosure, value: unknown): unknown {
  if (disclosure === 'publicImages' && Array.isArray(value)) {
    return publicImages(value.filter((image): image is ImageValue => typeof image === 'object' && image !== null));
  }
  return value;
}

/** Copies only the fields whose classification allows publication with these options. */
function copyAllowedFields(record: OcsRecord, options: PublicRecordOptions): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(record)) {
    const disclosure = disclosureOf(record, field);
    const copied = isDisclosed(disclosure, options) ? projectedValue(disclosure, value) : undefined;
    if (copied !== undefined) {
      output[field] = copied;
    }
  }
  return output;
}

/** A listing whose price is shown on request or hidden never publishes the price or what it includes. */
function applyListingPriceRule(record: OcsRecord, output: Record<string, unknown>): Record<string, unknown> {
  if (record.recordType !== 'listing' || !HIDDEN_PRICE_DISPLAYS.has(record.priceDisplay ?? 'shown')) {
    return output;
  }
  return Object.fromEntries(Object.entries(output).filter(([field]) => !LISTING_PRICE_FIELDS.has(field)));
}

/**
 * A listing names its seller publicly only when `sellerRole` says the seller is the creator, a consignee or an agent.
 * An owner reselling a work may be a private person (GDPR), and a missing role is treated the same way.
 */
function applyListingSellerRule(record: OcsRecord, output: Record<string, unknown>): Record<string, unknown> {
  if (record.recordType !== 'listing' || PUBLISHABLE_SELLER_ROLES.has(record.sellerRole ?? 'unknown')) {
    return output;
  }
  return Object.fromEntries(Object.entries(output).filter(([field]) => field !== 'seller'));
}

function projectValidRecord(record: OcsRecord, options: PublicRecordOptions): PublicProjection {
  if (record.visibility !== 'public') {
    return { kind: 'notPublic' };
  }
  const allowed = copyAllowedFields(record, options);
  const candidate = applyListingSellerRule(record, applyListingPriceRule(record, allowed));
  const reparsed = parseRecord(candidate);
  if (!reparsed.ok) {
    // Only reachable if a required field were classified non-public: a defect in this package, not in the input.
    throw new Error(`toPublicRecord produced an invalid ${record.recordType} record; this is a bug in the disclosure tables.`);
  }
  return { kind: 'public', record: reparsed.value };
}

/**
 * Builds the public version of a record by copying only allowlisted fields. Records and images are private unless
 * marked `visibility: "public"`. Opt-in categories (prices, sales, purchaseLinks, condition, provenance) are off by
 * default. The input is validated first and never modified; the output is a new, valid record.
 */
export function toPublicRecord<RecordValue extends OcsRecord>(record: RecordValue, options?: PublicRecordOptions): PublicProjection<RecordValue>;
export function toPublicRecord(record: OcsRecord, options: PublicRecordOptions = {}): PublicProjection {
  const validated = parseRecord(record);
  return validated.ok ? projectValidRecord(validated.value, options) : { kind: 'invalid', issues: validated.issues };
}
