/**
 * Open Creator Standard v0.2: record types, reference validator, public projection and JSON Schema.
 * The package has no framework, database or network dependency.
 */

export { SPEC_VERSION, SPEC_VERSION_PATTERN, SUPPORTED_SPEC_SERIES } from './version.js';
export * from './vocabularies.js';

// Record types
export type { Creator } from './records/creator.js';
export type { Registry } from './records/registry.js';
export type { CreativeWork } from './records/creativeWork.js';
export type { PhysicalObject } from './records/physicalObject.js';
export type { Listing } from './records/listing.js';
export type { Transfer } from './records/transfer.js';
export type { OcsRecord, RecordByType } from './records/recordSchemas.js';
export { RECORD_DESCRIPTIONS } from './records/recordSchemas.js';

// Limits apps may want to mirror in their forms
export { TEXT_LIMITS, DEFAULT_MAX_LIST_ITEMS } from './common/text.js';
export { URI_MAX_LENGTH } from './common/uri.js';
export { EXTENSION_LIMITS, EXTENSION_NAMESPACE_PATTERN } from './common/extensions.js';
export { MONEY_AMOUNT_PATTERN, CURRENCY_CODE_PATTERN, isValidMoneyAmount } from './common/money.js';
export { UUID_PATTERN } from './common/primitives.js';

// Validation
export type { IssueCode, IssuePathElement, ValidationIssue, ValidationResult } from './validation/issueCodes.js';
export { ISSUE_CODES, isIssueCode } from './validation/issueCodes.js';
export { formatIssuePath } from './validation/formatIssuePath.js';
export {
  parseRecord,
  parseRecordOfType,
  parseCreator,
  parseRegistry,
  parseCreativeWork,
  parsePhysicalObject,
  parseListing,
  parseTransfer,
} from './validation/parseRecord.js';
export { parseRecordJson, DEFAULT_MAX_RECORD_BYTES, type ParseRecordJsonOptions } from './validation/parseRecordJson.js';
export {
  checkReferences,
  REFERENCE_ISSUE_CODES,
  type CheckReferencesOptions,
  type ReferenceIssue,
  type ReferenceIssueCode,
} from './validation/checkReferences.js';

// Dates
export {
  parseEdtf,
  edtfBounds,
  EDTF_MAX_LENGTH,
  EDTF_PATTERN,
  type EdtfDate,
  type EdtfEndpoint,
  type EdtfParseFailure,
  type EdtfParseResult,
  type EdtfPrecision,
  type EdtfQualifier,
  type EdtfValue,
} from './edtf/parseEdtf.js';

// Identifiers and SKUs
export { hasGtinShape, isValidGtin } from './common/gtin.js';
export { luhnCheckDigit, isLuhnValid } from './sku/luhn.js';
export {
  formatSku,
  isCheckoutSafeSku,
  normalizeSkuInput,
  CHECKOUT_SAFE_SKU_PATTERN,
  SKU_PREFIX_ALPHABET,
  SKU_PREFIX_MIN_LENGTH,
  SKU_PREFIX_MAX_LENGTH,
  SKU_SERIAL_DIGITS,
  SKU_MAX_SERIAL,
  type FormatSkuResult,
  type SkuParts,
} from './sku/sku.js';

// Factory
export { cryptoIdGenerator, systemClock, type Clock, type FactoryDeps, type IdGenerator } from './factory/seams.js';
export { createRecord, updateRecord, type RecordChanges, type RecordDraft } from './factory/recordFactory.js';

// Disclosure
export { toPublicRecord, type PublicProjection, type PublicRecordOptions } from './disclosure/toPublicRecord.js';
export {
  DISCLOSURE_TABLES,
  OPT_IN_CATEGORIES,
  type Disclosure,
  type DisclosureTable,
  type OptInCategory,
} from './disclosure/disclosureTables.js';

// JSON Schema
export { buildJsonSchemas, serializeJsonSchema, type JsonSchemaFile } from './jsonSchema/buildJsonSchemas.js';
