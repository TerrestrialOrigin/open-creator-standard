## MODIFIED Requirements

### Requirement: Spec version handling
Records SHALL declare `specVersion` matching `0.3.<patch>`. A record declaring any other version SHALL produce exactly
one issue of code `unsupportedSpecVersion` and no field issues. `SPEC_VERSION` SHALL be exported as `0.3.0`.

#### Scenario: Older version
- **WHEN** a record declares `specVersion` `0.2.0`
- **THEN** parsing fails with exactly one issue of code `unsupportedSpecVersion`

#### Scenario: Newer version
- **WHEN** a record declares `specVersion` `0.4.0`
- **THEN** parsing fails with exactly one issue of code `unsupportedSpecVersion`

#### Scenario: Patch version
- **WHEN** a valid record declares `0.3.7`
- **THEN** parsing succeeds

### Requirement: Parsing JSON text with a size limit
`parseRecordJson(text, options)` SHALL refuse text whose UTF-8 size exceeds `maxBytes` (default 1 MiB) with one issue of
code `tooLarge` before parsing, SHALL report malformed JSON with one issue of code `invalidJson`, SHALL report an
object with two members of the same name (after unescaping) with one issue of code `duplicate` at that member's path,
and SHALL otherwise behave like `parseRecord`.

#### Scenario: Oversized input
- **WHEN** the text is larger than `maxBytes`
- **THEN** it returns one `tooLarge` issue without calling the JSON parser

#### Scenario: Malformed JSON
- **WHEN** the text is `{"recordType":`
- **THEN** it returns one `invalidJson` issue

#### Scenario: Duplicate key
- **WHEN** a creative work's text contains `"title"` twice
- **THEN** it returns one `duplicate` issue at path `title`

#### Scenario: Duplicate key spelled with an escape
- **WHEN** an object contains the members `"name"` and `"n\u0061me"`
- **THEN** it returns one `duplicate` issue at that object's path `name`

### Requirement: Referential integrity across a set of records
`checkReferences(records, options)` SHALL return an empty list when consistent, and otherwise issues for: two records
sharing an `id` (`duplicate`); a local reference whose `id` is not in the set (`danglingReference`); a local
reference to a record of the wrong type (`referenceTypeMismatch`); and a certificate whose physical object belongs to a
different work than its `workRef` (`inconsistentReference`). A reference is local when it has no `registryId` or its
`registryId` equals `options.localRegistryId`. Other references SHALL NOT be resolved. Expected targets: `workRef` →
`creativeWork`; `objectRef` → `physicalObject`; `listingRef` → `listing`; `creatorRef`, `ownerRef`,
`assigner.creatorRef`, `issuer.creatorRef`, seller and party references → `creator`; a certificate's
`replaces.certificateId` and a status entry's `certificateId` and `replacedBy.certificateId` → `certificate`.

#### Scenario: Consistent set
- **WHEN** a set holds a creator, a work crediting that creator, an object of that work and a listing of that object
- **THEN** `checkReferences` returns an empty list

#### Scenario: Object pointing at a creator
- **WHEN** an object's `workRef` holds a creator's ID
- **THEN** one `referenceTypeMismatch` issue names the object and the path `workRef`

#### Scenario: External reference
- **WHEN** an object's `workRef` has a `registryId` different from `localRegistryId`
- **THEN** no issue is reported for it

#### Scenario: Certificate for an object of another work
- **WHEN** a certificate's `objectRef` names an object whose `workRef` differs from the certificate's `workRef`
- **THEN** one `inconsistentReference` issue names the certificate and the path `objectRef`

#### Scenario: Status entry for a missing certificate
- **WHEN** a status list entry's `certificateId` is not in the set
- **THEN** one `danglingReference` issue names the status list and the path `entries[0].certificateId`

### Requirement: Record factory
`createRecord(input, deps)` SHALL fill `specVersion`, `id`, `createdAt` and `updatedAt` from the injected
`IdGenerator` and `Clock` and return a validation result. `updateRecord(record, changes, deps)` SHALL keep `id`,
`recordType`, `specVersion` and `createdAt`, set `updatedAt` from the clock, start a new revision (new `id`, `number`
+1, `previousId` = old revision id) when the record has a revision, and return a validation result. Both SHALL refuse
the signed record types `certificate` and `certificateStatusList`, which are issued only through `issueCertificate`
and `issueStatusList`.

#### Scenario: Deterministic creation
- **WHEN** `createRecord` runs with a fixed ID generator and a fixed clock
- **THEN** the record's `id`, `createdAt` and `updatedAt` equal the injected values

#### Scenario: Identity cannot be changed by an update
- **WHEN** `updateRecord` receives changes that include a different `id`
- **THEN** the result keeps the original `id`

#### Scenario: Invalid change
- **WHEN** `updateRecord` sets `title` to an empty string
- **THEN** it returns `ok: false` with an issue at path `title`

#### Scenario: Signed types refused
- **WHEN** `createRecord` is called with `recordType` `certificate`
- **THEN** it returns `ok: false` with an issue of code `invalidValue` at path `recordType`
