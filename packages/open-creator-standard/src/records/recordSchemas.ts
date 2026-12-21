import type { RecordType } from '../vocabularies.js';
import { type CreativeWork, creativeWorkSchema } from './creativeWork.js';
import { type Creator, creatorSchema } from './creator.js';
import { type Listing, listingSchema } from './listing.js';
import { type PhysicalObject, physicalObjectSchema } from './physicalObject.js';
import { type Registry, registrySchema } from './registry.js';
import { type Transfer, transferSchema } from './transfer.js';

/** Maps each record type to its TypeScript type. */
export interface RecordByType {
  creator: Creator;
  registry: Registry;
  creativeWork: CreativeWork;
  physicalObject: PhysicalObject;
  listing: Listing;
  transfer: Transfer;
}

/** Any record of the Open Creator Standard v0.2. */
export type OcsRecord = RecordByType[RecordType];

/** The schema of each record type, used for parsing and JSON Schema generation. */
export const RECORD_SCHEMAS = {
  creator: creatorSchema,
  registry: registrySchema,
  creativeWork: creativeWorkSchema,
  physicalObject: physicalObjectSchema,
  listing: listingSchema,
  transfer: transferSchema,
} as const;

/** Human-facing names and descriptions per record type, used in SPEC.md and the generated JSON Schema. */
export const RECORD_DESCRIPTIONS: Record<RecordType, { readonly title: string; readonly description: string }> = {
  creator: { title: 'Creator', description: 'A person, organization or collective that creates, sells or holds works.' },
  registry: { title: 'Registry', description: "A collection of records kept by one owner, such as an artist's registry or a gallery's inventory." },
  creativeWork: { title: 'Creative work', description: 'The intellectual creation, independent of any physical object that embodies it.' },
  physicalObject: { title: 'Physical object', description: 'One physical object embodying a creative work: an original, or one copy of an edition.' },
  listing: { title: 'Listing', description: "One seller's offer of one object: availability, asking price, purchase links and the seller's SKUs." },
  transfer: { title: 'Transfer', description: 'One change of hands of an object: a sale, gift, donation, return or similar event.' },
};
