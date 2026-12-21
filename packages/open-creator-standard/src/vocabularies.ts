/**
 * Closed vocabularies of the Open Creator Standard v0.2.
 *
 * Each list is exported so apps can build drop-downs from the same values the validator accepts.
 * Values are camelCase identifiers, never display labels; apps translate them for people.
 */

export const RECORD_TYPES = ['creator', 'registry', 'creativeWork', 'physicalObject', 'listing', 'transfer'] as const;
export type RecordType = (typeof RECORD_TYPES)[number];

/** Names reserved for later versions of the standard; records using them are rejected in v0.2. */
export const RESERVED_RECORD_TYPES = ['certificate', 'digitalObject', 'holding', 'relationship'] as const;

export const VISIBILITIES = ['private', 'public'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const CREATOR_KINDS = ['person', 'organization', 'collective'] as const;
export type CreatorKind = (typeof CREATOR_KINDS)[number];

export const REGISTRY_LOCATION_ROLES = ['canonical', 'mirror'] as const;
export type RegistryLocationRole = (typeof REGISTRY_LOCATION_ROLES)[number];

export const WORK_TYPES = [
  'painting',
  'drawing',
  'print',
  'photograph',
  'sculpture',
  'mixedMedia',
  'collage',
  'textile',
  'ceramics',
  'glass',
  'jewelry',
  'installation',
  'digitalArt',
  'video',
  'other',
] as const;
export type WorkType = (typeof WORK_TYPES)[number];

export const ALTERNATE_TITLE_TYPES = ['former', 'translated', 'descriptive', 'inscribed', 'other'] as const;
export type AlternateTitleType = (typeof ALTERNATE_TITLE_TYPES)[number];

export const CREATION_STATUSES = ['inProgress', 'completed', 'abandoned'] as const;
export type CreationStatus = (typeof CREATION_STATUSES)[number];

export const CREATOR_ROLES = [
  'artist',
  'author',
  'photographer',
  'printer',
  'publisher',
  'fabricator',
  'designer',
  'collaborator',
  'other',
] as const;
export type CreatorRole = (typeof CREATOR_ROLES)[number];

/**
 * Attribution qualifiers, following the Getty CDWA groups:
 * certain (`by`); uncertain; worked directly with the named creator; did not work directly with them;
 * influenced by them. Under the last two groups the named creator is not the maker.
 */
export const ATTRIBUTION_QUALIFIERS = [
  'by',
  'attributedTo',
  'formerlyAttributedTo',
  'probablyBy',
  'possiblyBy',
  'workshopOf',
  'studioOf',
  'assistantTo',
  'pupilOf',
  'associateOf',
  'followerOf',
  'circleOf',
  'schoolOf',
  'styleOf',
  'after',
  'copyistOf',
  'mannerOf',
] as const;
export type AttributionQualifier = (typeof ATTRIBUTION_QUALIFIERS)[number];

export const ORIGINALITIES = ['original', 'reproduction'] as const;
export type Originality = (typeof ORIGINALITIES)[number];

export const EDITION_TYPES = ['unique', 'limited', 'open'] as const;
export type EditionType = (typeof EDITION_TYPES)[number];

export const EDITION_COPY_TYPES = [
  'standard',
  'artistProof',
  'printersProof',
  'trialProof',
  'horsCommerce',
  'bonATirer',
  'other',
] as const;
export type EditionCopyType = (typeof EDITION_COPY_TYPES)[number];

export const DIMENSION_EXTENTS = ['overall', 'framed', 'image', 'sheet', 'platemark', 'mount'] as const;
export type DimensionExtent = (typeof DIMENSION_EXTENTS)[number];

export const LENGTH_UNITS = ['mm', 'cm', 'm', 'in', 'ft'] as const;
export type LengthUnit = (typeof LENGTH_UNITS)[number];

export const WEIGHT_UNITS = ['g', 'kg', 'oz', 'lb'] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

export const MEASUREMENT_QUALIFIERS = ['approximate', 'sight', 'maximum', 'variable'] as const;
export type MeasurementQualifier = (typeof MEASUREMENT_QUALIFIERS)[number];

export const INSCRIPTION_TYPES = [
  'signature',
  'date',
  'title',
  'dedication',
  'monogram',
  'stamp',
  'label',
  'mark',
  'editionNumber',
  'other',
] as const;
export type InscriptionType = (typeof INSCRIPTION_TYPES)[number];

export const CONDITION_GRADES = ['excellent', 'veryGood', 'good', 'fair', 'poor'] as const;
export type ConditionGrade = (typeof CONDITION_GRADES)[number];

export const PHYSICAL_STATES = ['intact', 'damaged', 'underRestoration', 'lost', 'stolen', 'destroyed'] as const;
export type PhysicalState = (typeof PHYSICAL_STATES)[number];

export const IMAGE_ROLES = [
  'front',
  'back',
  'detail',
  'signature',
  'inscription',
  'framed',
  'sideView',
  'installation',
  'inSitu',
  'progress',
  'study',
  'hangingHardware',
  'other',
] as const;
export type ImageRole = (typeof IMAGE_ROLES)[number];

export const IDENTIFIER_TYPES = [
  'catalogueNumber',
  'inventoryNumber',
  'sku',
  'gtin',
  'catalogueRaisonne',
  'accessionNumber',
  'uri',
  'other',
] as const;
export type IdentifierType = (typeof IDENTIFIER_TYPES)[number];

export const LISTING_STATUSES = ['available', 'reserved', 'sold', 'notForSale', 'withdrawn'] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const SELLER_ROLES = ['creator', 'owner', 'consignee', 'agent'] as const;
export type SellerRole = (typeof SELLER_ROLES)[number];

export const PRICE_DISPLAYS = ['shown', 'onRequest', 'hidden'] as const;
export type PriceDisplay = (typeof PRICE_DISPLAYS)[number];

export const PACKAGING_TYPES = ['tube', 'box', 'crate', 'envelope', 'other'] as const;
export type PackagingType = (typeof PACKAGING_TYPES)[number];

export const TRANSFER_TYPES = ['sale', 'gift', 'donation', 'return', 'exchange', 'inheritance', 'other'] as const;
export type TransferType = (typeof TRANSFER_TYPES)[number];

export const TRANSFER_STATUSES = ['pending', 'completed', 'cancelled', 'refunded'] as const;
export type TransferStatus = (typeof TRANSFER_STATUSES)[number];
