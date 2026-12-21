import type { envelopeShape } from '../records/envelope.js';
import type { RecordByType } from '../records/recordSchemas.js';
import type { RecordType } from '../vocabularies.js';

/** Categories of fields that are published only when the caller enables them. */
export const OPT_IN_CATEGORIES = ['prices', 'sales', 'purchaseLinks', 'condition', 'provenance'] as const;
export type OptInCategory = (typeof OPT_IN_CATEGORIES)[number];

/**
 * How a field is treated by the public projection:
 * `public` is copied; `publicImages` is copied keeping only images marked public; `private` is never copied;
 * an opt-in category is copied only when the caller enables it.
 */
export type Disclosure = 'public' | 'publicImages' | 'private' | OptInCategory;

/**
 * Every field of a record type must be classified: a missing field is a compile-time error, and so is an extra field
 * written in a table literal. The shared envelope table is typed against the envelope's own fields, so the spread
 * cannot bring in extras either.
 */
export type DisclosureTable<Fields> = { readonly [Field in keyof Required<Fields>]: Disclosure };

const ENVELOPE_DISCLOSURE: { readonly [Field in keyof typeof envelopeShape]: Disclosure } = {
  specVersion: 'public',
  id: 'public',
  createdAt: 'public',
  updatedAt: 'public',
  originRegistryId: 'public',
  revision: 'public',
  visibility: 'public',
  privateNotes: 'private',
  extensions: 'private',
};

const CREATOR_DISCLOSURE: DisclosureTable<RecordByType['creator']> = {
  ...ENVELOPE_DISCLOSURE,
  recordType: 'public',
  name: 'public',
  sortName: 'public',
  alternateNames: 'public',
  kind: 'public',
  birthDate: 'public',
  deathDate: 'public',
  nationality: 'public',
  basedIn: 'public',
  biography: 'public',
  websiteUrl: 'public',
  links: 'public',
  identifiers: 'public',
};

const REGISTRY_DISCLOSURE: DisclosureTable<RecordByType['registry']> = {
  ...ENVELOPE_DISCLOSURE,
  recordType: 'public',
  name: 'public',
  description: 'public',
  ownerRef: 'public',
  locations: 'public',
};

const CREATIVE_WORK_DISCLOSURE: DisclosureTable<RecordByType['creativeWork']> = {
  ...ENVELOPE_DISCLOSURE,
  recordType: 'public',
  title: 'public',
  alternateTitles: 'public',
  creators: 'public',
  creatorDisplay: 'public',
  workType: 'public',
  workTypeLabel: 'public',
  creation: 'public',
  description: 'public',
  subjects: 'public',
  styles: 'public',
  keywords: 'public',
  colors: 'public',
  series: 'public',
  identifiers: 'public',
  rights: 'public',
  images: 'publicImages',
};

const PHYSICAL_OBJECT_DISCLOSURE: DisclosureTable<RecordByType['physicalObject']> = {
  ...ENVELOPE_DISCLOSURE,
  recordType: 'public',
  workRef: 'public',
  originality: 'public',
  edition: 'public',
  medium: 'public',
  materials: 'public',
  support: 'public',
  techniques: 'public',
  dimensions: 'public',
  framing: 'public',
  inscriptions: 'public',
  condition: 'condition',
  physicalState: 'condition',
  provenance: 'provenance',
  exhibitionHistory: 'public',
  literature: 'public',
  location: 'private',
  identifiers: 'public',
  images: 'publicImages',
};

const LISTING_DISCLOSURE: DisclosureTable<RecordByType['listing']> = {
  ...ENVELOPE_DISCLOSURE,
  recordType: 'public',
  objectRef: 'public',
  status: 'public',
  seller: 'public',
  sellerRole: 'private',
  price: 'prices',
  priceDisplay: 'public',
  priceIncludesTax: 'prices',
  identifiers: 'private',
  purchaseLinks: 'purchaseLinks',
  shipping: 'private',
};

const TRANSFER_DISCLOSURE: DisclosureTable<RecordByType['transfer']> = {
  ...ENVELOPE_DISCLOSURE,
  recordType: 'public',
  objectRef: 'public',
  transferType: 'public',
  status: 'public',
  date: 'sales',
  price: 'sales',
  priceIncludes: 'sales',
  channel: 'sales',
  listingRef: 'private',
  fromParty: 'private',
  toParty: 'private',
  identifiers: 'private',
};

/** The disclosure class of every field of every record type. Exported for documentation and tests. */
export const DISCLOSURE_TABLES: { readonly [Type in RecordType]: DisclosureTable<RecordByType[Type]> } = {
  creator: CREATOR_DISCLOSURE,
  registry: REGISTRY_DISCLOSURE,
  creativeWork: CREATIVE_WORK_DISCLOSURE,
  physicalObject: PHYSICAL_OBJECT_DISCLOSURE,
  listing: LISTING_DISCLOSURE,
  transfer: TRANSFER_DISCLOSURE,
};
