# public-disclosure Specification

## Purpose
TBD - created by archiving change add-open-creator-standard. Update Purpose after archive.
## Requirements
### Requirement: Private by default
A valid record without `visibility: "public"` SHALL project to `{ kind: "notPublic" }` (validity is checked first; see
"Invalid input is reported, not published"). Images without
`visibility: "public"` SHALL be omitted from a public record.

#### Scenario: Default record
- **WHEN** a creative work without `visibility` is projected
- **THEN** the result is `{ kind: "notPublic" }`

#### Scenario: Mixed images
- **WHEN** a public object has one public front image and one image with no visibility
- **THEN** the public record contains only the front image

### Requirement: Allowlist projection
`toPublicRecord(record, options)` SHALL build the public record by copying only fields classified as public, plus
fields in opt-in categories the caller enabled. Every field of every record type SHALL be classified, and a field
without a classification SHALL be a compile-time error.

#### Scenario: Unclassified field cannot exist
- **WHEN** a field is added to a record schema without a disclosure classification
- **THEN** type-checking fails

#### Scenario: Output stays inside the allowlist
- **WHEN** a record with every field filled is projected with all opt-ins enabled
- **THEN** every field in the output is classified public or belongs to an enabled category

### Requirement: Opt-in categories
These fields SHALL appear only when their category is enabled: `prices` (listing `price`, `priceIncludesTax`);
`sales` (transfer `date`, `price`, `priceIncludes`, `channel`); `purchaseLinks` (listing `purchaseLinks`);
`condition` (object `condition`, `physicalState`); `provenance` (object `provenance`). A listing price SHALL NOT appear when
`priceDisplay` is `onRequest` or `hidden`, even with `prices` enabled.

#### Scenario: Prices off by default
- **WHEN** a public listing with a price is projected with no options
- **THEN** the output has no `price`

#### Scenario: Price on request
- **WHEN** a public listing has `priceDisplay` `onRequest` and is projected with `prices` enabled
- **THEN** the output has no `price` and keeps `priceDisplay` `onRequest`

### Requirement: Private sellers are not named
A public listing SHALL include `seller` only when `sellerRole` is `creator`, `consignee` or `agent`. A listing whose
`sellerRole` is `owner` or absent SHALL be published without `seller`, because the owner may be a private person.

#### Scenario: Private collector reselling
- **WHEN** a public listing has `sellerRole` `owner` and a `seller` name
- **THEN** the output has no `seller`

#### Scenario: Gallery on consignment
- **WHEN** a public listing has `sellerRole` `consignee` and a `seller`
- **THEN** the output keeps `seller`

### Requirement: Never-public fields
A public record SHALL never contain `privateNotes`, `extensions`, object `location`, listing `identifiers`,
`sellerRole` or `shipping`, or transfer `fromParty`, `toParty`, `listingRef` or `identifiers`, whatever the options.

#### Scenario: Buyer never published
- **WHEN** a public completed sale with a `toParty` is projected with every opt-in enabled
- **THEN** the output has no `toParty`, `fromParty`, `listingRef` or `identifiers`

#### Scenario: Location never published
- **WHEN** a public object with a `location` is projected
- **THEN** the output has no `location`

### Requirement: Public records are valid records
Every public record SHALL itself parse successfully with `parseRecord`.

#### Scenario: Round trip
- **WHEN** any example record is made public and projected
- **THEN** `parseRecord` accepts the output

### Requirement: Projection does not mutate its input
`toPublicRecord` SHALL return new objects and SHALL NOT modify the record passed in.

#### Scenario: Input unchanged
- **WHEN** a record is projected
- **THEN** a deep comparison shows the input record unchanged

### Requirement: Invalid input is reported, not published
`toPublicRecord` SHALL validate its input and SHALL return `{ kind: "invalid", issues }` instead of a public record when
the input is not a valid record.

#### Scenario: Corrupt record
- **WHEN** a record marked public has an empty `title`
- **THEN** the result is `{ kind: "invalid" }` with an issue at path `title`

