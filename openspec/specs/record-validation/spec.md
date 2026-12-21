# record-validation Specification

## Purpose
TBD - created by archiving change add-open-creator-standard. Update Purpose after archive.
## Requirements
### Requirement: Parsing never throws on bad input
`parseRecord(input)` and the per-type parsers SHALL return `{ ok: true, value }` or `{ ok: false, issues }` for any
input, including `null`, arrays, strings and objects of the wrong shape, and SHALL NOT throw.

#### Scenario: Non-object input
- **WHEN** `parseRecord(null)` or `parseRecord("x")` is called
- **THEN** it returns `ok: false` with one issue of code `invalidType` at the root path

#### Scenario: All problems reported
- **WHEN** a record has three independent invalid fields
- **THEN** all three issues are returned, each with its own path

### Requirement: Issues use the package's own vocabulary
Each issue SHALL have `path` (an array of keys and indexes), `code` (one of `required`, `unknownField`,
`invalidType`, `invalidFormat`, `invalidValue`, `tooLong`, `tooShort`, `tooMany`, `outOfRange`, `duplicate`,
`inconsistent`, `unsupportedSpecVersion`, `unknownRecordType`, `invalidJson`, `tooLarge`) and a non-empty English
`message`. `formatIssuePath` SHALL render paths as dotted keys with bracketed indexes.

#### Scenario: Path formatting
- **WHEN** an issue's path is `["dimensions", "sets", 0, "height"]`
- **THEN** `formatIssuePath` returns `dimensions.sets[0].height`

#### Scenario: Missing versus wrong type
- **WHEN** `title` is absent in one record and the number 5 in another
- **THEN** the issue codes are `required` and `invalidType` respectively

### Requirement: Dispatch on record type
`parseRecord` SHALL validate `recordType` first and then validate the input only against that record type's schema,
so issues refer to the intended type and not to every alternative.

#### Scenario: Listing errors stay listing errors
- **WHEN** a listing is missing `status`
- **THEN** the only issue is `required` at path `status`

### Requirement: Spec version handling
Records SHALL declare `specVersion` matching `0.2.<patch>`. A record declaring any other version SHALL produce exactly
one issue of code `unsupportedSpecVersion` and no field issues. `SPEC_VERSION` SHALL be exported as `0.2.0`.

#### Scenario: Newer version
- **WHEN** a record declares `specVersion` `0.3.0`
- **THEN** parsing fails with exactly one issue of code `unsupportedSpecVersion`

#### Scenario: Patch version
- **WHEN** a valid record declares `0.2.7`
- **THEN** parsing succeeds

### Requirement: Parsing JSON text with a size limit
`parseRecordJson(text, options)` SHALL refuse text whose UTF-8 size exceeds `maxBytes` (default 1 MiB) with one issue of
code `tooLarge` before parsing, SHALL report malformed JSON with one issue of code `invalidJson`, and SHALL otherwise
behave like `parseRecord`.

#### Scenario: Oversized input
- **WHEN** the text is larger than `maxBytes`
- **THEN** it returns one `tooLarge` issue without calling the JSON parser

#### Scenario: Malformed JSON
- **WHEN** the text is `{"recordType":`
- **THEN** it returns one `invalidJson` issue

### Requirement: Referential integrity across a set of records
`checkReferences(records, options)` SHALL return an empty list when consistent, and otherwise issues for: two records
sharing an `id` (`duplicate`); a local reference whose `id` is not in the set (`danglingReference`); and a local
reference to a record of the wrong type (`referenceTypeMismatch`). A reference is local when it has no `registryId`
or its `registryId` equals `options.localRegistryId`. Other references SHALL NOT be resolved. Expected targets:
`workRef` → `creativeWork`; `objectRef` → `physicalObject`; `listingRef` → `listing`; `creatorRef`, `ownerRef`,
`assigner.creatorRef`, seller and party references → `creator`.

#### Scenario: Consistent set
- **WHEN** a set holds a creator, a work crediting that creator, an object of that work and a listing of that object
- **THEN** `checkReferences` returns an empty list

#### Scenario: Object pointing at a creator
- **WHEN** an object's `workRef` holds a creator's ID
- **THEN** one `referenceTypeMismatch` issue names the object and the path `workRef`

#### Scenario: External reference
- **WHEN** an object's `workRef` has a `registryId` different from `localRegistryId`
- **THEN** no issue is reported for it

### Requirement: Record factory
`createRecord(input, deps)` SHALL fill `specVersion`, `id`, `createdAt` and `updatedAt` from the injected
`IdGenerator` and `Clock` and return a validation result. `updateRecord(record, changes, deps)` SHALL keep `id`,
`recordType`, `specVersion` and `createdAt`, set `updatedAt` from the clock, start a new revision (new `id`, `number`
+1, `previousId` = old revision id) when the record has a revision, and return a validation result.

#### Scenario: Deterministic creation
- **WHEN** `createRecord` runs with a fixed ID generator and a fixed clock
- **THEN** the record's `id`, `createdAt` and `updatedAt` equal the injected values

#### Scenario: Identity cannot be changed by an update
- **WHEN** `updateRecord` receives changes that include a different `id`
- **THEN** the result keeps the original `id`

#### Scenario: Invalid change
- **WHEN** `updateRecord` sets `title` to an empty string
- **THEN** it returns `ok: false` with an issue at path `title`

