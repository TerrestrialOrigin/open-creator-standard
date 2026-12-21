/**
 * Fully populated valid records of every type: every optional field is set, so a field added to a record type
 * without updating these builders fails type-checking (`Required<…>`). Each record is marked public and carries
 * public, private and unmarked images, every opt-in field and every never-public field.
 * References use `TEST_IDS`, so the six records form a consistent set.
 * Excluded from the build (tsconfig.build.json).
 */
import type { RecordByType } from '../records/recordSchemas.js';
import type { RecordType } from '../vocabularies.js';
import { TEST_CREATED_AT, TEST_IDS, TEST_UPDATED_AT } from './recordBuilders.js';

/** Ids used only by the fully populated records, next to `TEST_IDS`. */
export const FULL_RECORD_IDS = {
  previousRevision: 'a0b1c2d3-e4f5-4a6b-8c7d-9e0f1a2b3c4d',
  unmarkedImage: 'ae9c6e3a-1d2b-4a8c-9e7f-3b2c1d0e9f8a',
  secondPublicImage: 'bf0d7f4b-2e3c-4b9d-8f8a-4c3d2e1f0a9b',
} as const;

/** The ids of the images marked public in `images` of the full work and object, in list order. */
export const FULL_RECORD_PUBLIC_IMAGE_IDS: readonly string[] = [TEST_IDS.image, FULL_RECORD_IDS.secondPublicImage];

export type FullRecordByType = { readonly [Type in RecordType]: Required<RecordByType[Type]> };

type EnvelopeField = 'specVersion' | 'id' | 'createdAt' | 'updatedAt' | 'originRegistryId' | 'revision' | 'visibility' | 'privateNotes' | 'extensions';

const FULL_ENVELOPE: Omit<Required<Pick<RecordByType['creator'], EnvelopeField>>, 'id'> = {
  specVersion: '0.2.0',
  createdAt: TEST_CREATED_AT,
  updatedAt: TEST_UPDATED_AT,
  originRegistryId: TEST_IDS.registry,
  revision: { id: TEST_IDS.revision, number: 2, previousId: FULL_RECORD_IDS.previousRevision },
  visibility: 'public',
  privateNotes: 'Private studio note: stretcher bought second-hand.',
  extensions: { 'org.example.gallery': { consignmentId: 'C-17', commissionPercent: 40 } },
};

const FULL_IDENTIFIERS: Required<RecordByType['creativeWork']>['identifiers'] = [
  {
    type: 'inventoryNumber',
    value: 'JS-2026-042',
    label: 'Studio inventory',
    assigner: { name: 'Jane Smith', creatorRef: { id: TEST_IDS.creator } },
  },
  { type: 'uri', value: 'https://registry.example.org/records/42' },
];

const FULL_IMAGES: Required<RecordByType['creativeWork']>['images'] = [
  {
    id: TEST_IDS.image,
    uri: 'https://images.example.org/works/42/front.jpg',
    role: 'front',
    isPrimary: true,
    mediaType: 'image/jpeg',
    sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    widthPx: 4000,
    heightPx: 3000,
    capturedAt: '2026-11-30T09:00:00Z',
    caption: 'Front view',
    altText: 'A harbour at dusk with small boats',
    credit: 'Photo: Jane Smith',
    visibility: 'public',
  },
  { id: TEST_IDS.secondImage, uri: 'assets/2026-0042/back.jpg', role: 'back', visibility: 'private' },
  { id: FULL_RECORD_IDS.unmarkedImage, uri: 'assets/2026-0042/detail.jpg', role: 'detail' },
  { id: FULL_RECORD_IDS.secondPublicImage, uri: 'assets/2026-0042/signature.jpg', role: 'signature', visibility: 'public' },
];

const FULL_CREATOR: Required<RecordByType['creator']> = {
  ...FULL_ENVELOPE,
  id: TEST_IDS.creator,
  recordType: 'creator',
  name: 'Jane Smith',
  sortName: 'Smith, Jane',
  alternateNames: ['J. Smith'],
  kind: 'person',
  birthDate: '1950-03-14',
  deathDate: '2025~',
  nationality: 'American',
  basedIn: 'Portland, Maine',
  biography: 'Painter of harbours and coastlines.\nWorks in oil on linen.',
  websiteUrl: 'https://janesmith.example.org',
  links: [{ url: 'https://social.example.org/@janesmith', label: 'Social profile' }],
  identifiers: FULL_IDENTIFIERS,
};

const FULL_REGISTRY: Required<RecordByType['registry']> = {
  ...FULL_ENVELOPE,
  id: TEST_IDS.registry,
  recordType: 'registry',
  name: 'Jane Smith Studio Registry',
  description: 'Every work made in the studio since 1975.',
  ownerRef: { id: TEST_IDS.creator },
  locations: [
    { url: 'https://registry.example.org/', role: 'canonical' },
    { url: 'https://mirror.example.org/registry/', role: 'mirror' },
  ],
};

const FULL_CREATIVE_WORK: Required<RecordByType['creativeWork']> = {
  ...FULL_ENVELOPE,
  id: TEST_IDS.creativeWork,
  recordType: 'creativeWork',
  title: 'Harbour at Dusk',
  alternateTitles: [{ title: 'Le port au crépuscule', type: 'translated', language: 'fr' }],
  creators: [{ name: 'Jane Smith', creatorRef: { id: TEST_IDS.creator }, role: 'artist', attribution: 'by', extent: 'Painting' }],
  creatorDisplay: 'Jane Smith (American, born 1950)',
  workType: 'painting',
  workTypeLabel: 'Oil painting',
  creation: { date: '2026-04', display: 'April 2026', place: 'Portland, Maine', status: 'completed' },
  description: 'Small boats returning to the harbour as the light fades.',
  subjects: ['harbours', 'boats'],
  styles: ['impressionism'],
  keywords: ['dusk', 'sea'],
  colors: ['blue', 'orange'],
  series: { name: 'Harbour Studies', position: '3' },
  identifiers: FULL_IDENTIFIERS,
  rights: {
    copyrightNotice: '© 2026 Jane Smith',
    copyrightHolder: 'Jane Smith',
    license: { uri: 'https://creativecommons.org/licenses/by-nc-nd/4.0/', label: 'CC BY-NC-ND 4.0' },
  },
  images: FULL_IMAGES,
};

const FULL_PHYSICAL_OBJECT: Required<RecordByType['physicalObject']> = {
  ...FULL_ENVELOPE,
  id: TEST_IDS.physicalObject,
  recordType: 'physicalObject',
  workRef: { id: TEST_IDS.creativeWork },
  originality: 'original',
  edition: { type: 'limited', size: 50, proofCount: 5, copyType: 'standard', copyNumber: 12, display: '12/50' },
  medium: 'Oil on linen',
  materials: ['oil paint', 'linen'],
  support: 'Stretched linen canvas',
  techniques: ['impasto', 'glazing'],
  dimensions: {
    display: '50 × 40 × 3 cm',
    sets: [
      { extent: 'overall', unit: 'cm', qualifier: 'approximate', height: 50, width: 40, depth: 3, diameter: 1, weight: { value: 1.2, unit: 'kg' } },
      { extent: 'framed', unit: 'cm', height: 60, width: 50, depth: 5 },
    ],
  },
  framing: { framed: true, description: 'Oak float frame', readyToHang: true },
  inscriptions: [{ type: 'signature', position: 'lower right', text: 'J. Smith', description: 'Signed in black oil paint' }],
  condition: { grade: 'excellent', notes: 'No visible wear.', assessedOn: '2026-11-30', assessedBy: 'Jane Smith' },
  physicalState: 'intact',
  provenance: 'Studio of the artist, Portland, Maine.',
  exhibitionHistory: 'Spring Open, Portland, 2026.',
  literature: 'Harbour Studies catalogue, plate 3.',
  location: { name: 'Studio', subLocation: 'Rack B' },
  identifiers: FULL_IDENTIFIERS,
  images: FULL_IMAGES,
};

const FULL_LISTING: Required<RecordByType['listing']> = {
  ...FULL_ENVELOPE,
  id: TEST_IDS.listing,
  recordType: 'listing',
  objectRef: { id: TEST_IDS.physicalObject },
  status: 'available',
  seller: { name: 'Jane Smith', creatorRef: { id: TEST_IDS.creator } },
  sellerRole: 'creator',
  price: { amount: '1250.00', currency: 'USD' },
  priceDisplay: 'shown',
  priceIncludesTax: false,
  identifiers: [{ type: 'sku', value: 'JS00004275', assigner: { name: 'Jane Smith', creatorRef: { id: TEST_IDS.creator } } }],
  purchaseLinks: [{ platform: 'Etsy', url: 'https://www.etsy.example.org/listing/4275', label: 'Buy on Etsy' }],
  shipping: { package: { unit: 'cm', height: 60, width: 50, depth: 8, weight: { value: 3.5, unit: 'kg' } }, packaging: 'box' },
};

const FULL_TRANSFER: Required<RecordByType['transfer']> = {
  ...FULL_ENVELOPE,
  id: TEST_IDS.transfer,
  recordType: 'transfer',
  objectRef: { id: TEST_IDS.physicalObject },
  transferType: 'sale',
  status: 'completed',
  date: '2026-12-05',
  price: { amount: '1250.00', currency: 'USD' },
  priceIncludes: { shipping: true, tax: false },
  channel: 'Studio sale',
  listingRef: { id: TEST_IDS.listing },
  fromParty: { name: 'Jane Smith', creatorRef: { id: TEST_IDS.creator } },
  toParty: { name: 'Alex Collector' },
  identifiers: [{ type: 'other', value: 'ORDER-9917', label: 'Order number' }],
};

export function buildFullCreator(): Required<RecordByType['creator']> {
  return structuredClone(FULL_CREATOR);
}

export function buildFullRegistry(): Required<RecordByType['registry']> {
  return structuredClone(FULL_REGISTRY);
}

export function buildFullCreativeWork(): Required<RecordByType['creativeWork']> {
  return structuredClone(FULL_CREATIVE_WORK);
}

export function buildFullPhysicalObject(): Required<RecordByType['physicalObject']> {
  return structuredClone(FULL_PHYSICAL_OBJECT);
}

export function buildFullListing(): Required<RecordByType['listing']> {
  return structuredClone(FULL_LISTING);
}

export function buildFullTransfer(): Required<RecordByType['transfer']> {
  return structuredClone(FULL_TRANSFER);
}

/** One fully populated record of every type, keyed by type; a fresh copy on every call. */
export function buildAllFullRecords(): FullRecordByType {
  return {
    creator: buildFullCreator(),
    registry: buildFullRegistry(),
    creativeWork: buildFullCreativeWork(),
    physicalObject: buildFullPhysicalObject(),
    listing: buildFullListing(),
    transfer: buildFullTransfer(),
  };
}
