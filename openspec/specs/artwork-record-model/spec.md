# artwork-record-model Specification

## Purpose
TBD - created by archiving change add-open-creator-standard. Update Purpose after archive.
## Requirements
### Requirement: Record types
The standard SHALL define exactly six record types for version 0.2, identified by `recordType`: `creator`,
`registry`, `creativeWork`, `physicalObject`, `listing` and `transfer`. The names `certificate`, `digitalObject`,
`holding` and `relationship` SHALL be reserved for later versions.

#### Scenario: Known record type accepted
- **WHEN** a record with `recordType` `creativeWork` and all required fields is parsed
- **THEN** parsing succeeds and the value is typed as a creative work

#### Scenario: Reserved or unknown record type rejected
- **WHEN** a record with `recordType` `certificate` or `painting` is parsed
- **THEN** parsing fails with one issue of code `unknownRecordType` at path `recordType`

### Requirement: Common envelope
Every record SHALL carry `specVersion`, `recordType`, `id`, `createdAt` and `updatedAt`, and MAY carry
`originRegistryId`, `revision` (`id`, `number` ≥ 1, optional `previousId`), `visibility` (`private` or `public`,
default private), `privateNotes` and `extensions`. `updatedAt` SHALL NOT be earlier than `createdAt`.

#### Scenario: Missing envelope field
- **WHEN** a record omits `createdAt`
- **THEN** parsing fails with an issue of code `required` at path `createdAt`

#### Scenario: Update time before creation time
- **WHEN** `updatedAt` is `2026-01-01T00:00:00Z` and `createdAt` is `2026-02-01T00:00:00Z`
- **THEN** parsing fails with an issue of code `inconsistent` at path `updatedAt`

#### Scenario: Offsets compared as instants
- **WHEN** `createdAt` is `2026-01-01T10:00:00+02:00` and `updatedAt` is `2026-01-01T09:00:00Z`
- **THEN** parsing succeeds, because 09:00Z is later than 08:00Z

### Requirement: Minimal required fields
Beyond the envelope, only these fields SHALL be required: `creator.name`; `registry.name`; `creativeWork.title` and
at least one `creativeWork.creators` entry with a `name`; `physicalObject.workRef`; `listing.objectRef` and
`listing.status`; `transfer.objectRef`, `transfer.transferType` and `transfer.status`. Every other field SHALL be
optional.

#### Scenario: Minimal creative work
- **WHEN** a creative work has only the envelope, `title` "Untitled" and one creator `{ "name": "Jane Smith" }`
- **THEN** parsing succeeds

#### Scenario: Minimal physical object
- **WHEN** a physical object has only the envelope and `workRef`
- **THEN** parsing succeeds

#### Scenario: Creative work without creators
- **WHEN** a creative work has an empty `creators` list
- **THEN** parsing fails with an issue of code `tooShort` at path `creators`

### Requirement: Strict records
Records and every nested object SHALL reject fields that the standard does not define. `extensions` SHALL be the only
place for additional data.

#### Scenario: Unknown field
- **WHEN** a physical object contains a top-level field `commissionPercent`
- **THEN** parsing fails with an issue of code `unknownField` at path `commissionPercent`

#### Scenario: Unknown nested field
- **WHEN** a dimension set contains `color`
- **THEN** parsing fails with an issue of code `unknownField` at that set's `color` path

### Requirement: Plain text fields
All text fields SHALL be plain text. Single-line fields SHALL reject control characters (U+0000–U+001F, U+007F,
U+2028, U+2029). Multi-line fields (`description`, `biography`, `privateNotes`, `provenance`, `exhibitionHistory`,
`literature`, condition `notes`, inscription `text` and `description`) SHALL allow tab, line feed and carriage return
and reject other control characters (U+2028 and U+2029 included). No text field SHALL be blank or whitespace-only.
Lengths are counted in Unicode code points. Text SHALL be at most 200 characters, except: titles and alternate titles
500; statements 1,000 (`medium`, `creatorDisplay`, creation `display`, `copyrightNotice`, dimensions `display`, image
`caption` and `altText`, framing `description`, inscription `text` and `description`); purchase link `platform` and
transfer `channel` 100; and the other multi-line fields 20,000.

#### Scenario: Control character in a title
- **WHEN** a title contains U+0007
- **THEN** parsing fails with an issue of code `invalidFormat` at path `title`

#### Scenario: Line breaks in a description
- **WHEN** a description contains line feeds
- **THEN** parsing succeeds

#### Scenario: Whitespace-only title
- **WHEN** the title is three spaces
- **THEN** parsing fails at path `title`

#### Scenario: Over-long title
- **WHEN** the title is 501 characters
- **THEN** parsing fails with an issue of code `tooLong` at path `title`

#### Scenario: Line separator in a description
- **WHEN** a description contains U+2028
- **THEN** parsing fails with an issue of code `invalidFormat` at path `description`

### Requirement: Bounded lists and values
Lists SHALL be bounded: identifiers 50, images 100, links 20, registry locations 10, inscriptions 50, work creators 50,
alternate titles 20, dimension sets 6, purchase links 20, string lists 50 (`colors` 20). EDTF strings SHALL be at most
25 characters, URIs at most 2,000 and timestamps at most 64.

#### Scenario: Too many identifiers
- **WHEN** a creative work has 51 identifiers
- **THEN** parsing fails with an issue of code `tooMany` at path `identifiers`

### Requirement: Creator record
A creator SHALL have `name` and MAY have `sortName`, `alternateNames`, `kind` (`person`, `organization`,
`collective`), `birthDate` and `deathDate` (EDTF), `nationality`, `basedIn`, `biography`, `websiteUrl` (https),
`links` (label and https URL) and `identifiers`. `deathDate` SHALL NOT be earlier than `birthDate`. The standard SHALL
NOT define contact details, postal addresses, tax identifiers or payment details.

#### Scenario: Creator with personal fields
- **WHEN** a creator has `birthDate` `1975`, `nationality` "American" and `websiteUrl` `https://janesmith.art`
- **THEN** parsing succeeds

#### Scenario: Contact details are not part of the standard
- **WHEN** a creator contains `email`
- **THEN** parsing fails with an issue of code `unknownField` at path `email`

#### Scenario: Death before birth
- **WHEN** a creator has `birthDate` `1975` and `deathDate` `1960`
- **THEN** parsing fails with an issue of code `inconsistent` at path `deathDate`

### Requirement: Registry record
A registry SHALL have `name` and MAY have `description`, `ownerRef` (a reference to a creator) and `locations`, each
with an https `url` and a `role` of `canonical` or `mirror`. At most one location SHALL be `canonical`, and each
location URL SHALL appear once.

#### Scenario: Two canonical locations
- **WHEN** a registry lists two locations with role `canonical`
- **THEN** parsing fails with an issue of code `duplicate`

#### Scenario: Repeated location URL
- **WHEN** a registry lists the same URL twice
- **THEN** parsing fails with an issue of code `duplicate` at the second location's `url`

### Requirement: Creative work record
A creative work SHALL have `title` and `creators` and MAY have `alternateTitles` (title, optional type `former`,
`translated`, `descriptive`, `inscribed`, `other`, optional BCP 47 `language`), `creatorDisplay`, `workType` (one of
`painting`, `drawing`, `print`, `photograph`, `sculpture`, `mixedMedia`, `collage`, `textile`, `ceramics`, `glass`,
`jewelry`, `installation`, `digitalArt`, `video`, `other`), `workTypeLabel`, `creation` (`date` EDTF, `display`,
`place`, `status` of `inProgress`, `completed` or `abandoned`), `description`, `subjects`, `styles`, `keywords`,
`colors`, `series` (`name`, optional `position`), `identifiers`, `rights` (`copyrightNotice`, `copyrightHolder`,
`license` with `uri` and optional `label`) and `images`.

Each `creators` entry SHALL have `name` and MAY have `creatorRef`, `role` (`artist`, `author`, `photographer`,
`printer`, `publisher`, `fabricator`, `designer`, `collaborator`, `other`), `attribution` (`by`, `attributedTo`,
`formerlyAttributedTo`, `probablyBy`, `possiblyBy`, `workshopOf`, `studioOf`, `assistantTo`, `pupilOf`,
`associateOf`, `followerOf`, `circleOf`, `schoolOf`, `styleOf`, `after`, `copyistOf`, `mannerOf`) and `extent`.

#### Scenario: Work in progress with a start date
- **WHEN** a work has `creation` `{ "date": "2026-11-03/..", "status": "inProgress" }`
- **THEN** parsing succeeds

#### Scenario: Secondary-market attribution
- **WHEN** a creator entry has `attribution` `circleOf`
- **THEN** parsing succeeds

#### Scenario: Unknown work type
- **WHEN** `workType` is `oilPainting`
- **THEN** parsing fails with an issue of code `invalidValue` at path `workType`

#### Scenario: Duplicate list entries
- **WHEN** `subjects` contains "Landscape" twice
- **THEN** parsing fails with an issue of code `duplicate` at path `subjects[1]` (the repeated entry)

### Requirement: Physical object record
A physical object SHALL have `workRef` and MAY have `originality` (`original`, `reproduction`), `edition`, `medium`,
`materials`, `support`, `techniques`, `dimensions`, `framing` (required `framed` boolean, `description`, `readyToHang`),
`inscriptions`, `condition`, `physicalState` (`intact`, `damaged`, `underRestoration`, `lost`, `stolen`,
`destroyed`), `provenance`, `exhibitionHistory`, `literature`, `location` (`name`, `subLocation`), `identifiers` and
`images`.

#### Scenario: Gallery intake minimum plus label fields
- **WHEN** an object has `workRef`, `medium` "Acrylic on canvas", an `overall` dimension set 12 × 16 in and one public
  front image
- **THEN** parsing succeeds

### Requirement: Editions
`edition` SHALL have `type` (`unique`, `limited`, `open`) and MAY have `size`, `proofCount`, `copyType` (`standard`,
`artistProof`, `printersProof`, `trialProof`, `horsCommerce`, `bonATirer`, `other`), `copyNumber` and `display`. A
`unique` edition SHALL NOT have `size`, `proofCount` or `copyNumber`. For a `standard` copy, `copyNumber` SHALL NOT
exceed `size` when both are present. Numbers SHALL be positive integers.

#### Scenario: Numbered print
- **WHEN** an edition is `{ "type": "limited", "size": 50, "copyType": "standard", "copyNumber": 12 }`
- **THEN** parsing succeeds

#### Scenario: Number above edition size
- **WHEN** an edition is limited with `size` 5 and standard `copyNumber` 6
- **THEN** parsing fails with an issue of code `inconsistent` at path `edition.copyNumber`

#### Scenario: Numbered unique work
- **WHEN** an edition is `unique` with `copyNumber` 1
- **THEN** parsing fails with an issue of code `inconsistent`

### Requirement: Dimensions
`dimensions` SHALL have optional `display` and optional `sets`. Each set SHALL have `extent` (`overall`, `framed`,
`image`, `sheet`, `platemark`, `mount`) and `unit` (`mm`, `cm`, `m`, `in`, `ft`), at least one of `height`, `width`,
`depth`, `diameter` or `weight`, and MAY have `qualifier` (`approximate`, `sight`, `maximum`, `variable`). Lengths
SHALL be finite numbers greater than 0 and at most 100,000. `weight` SHALL have `value` (> 0, ≤ 1,000,000) and `unit`
(`g`, `kg`, `oz`, `lb`). Each extent SHALL appear at most once.

#### Scenario: Unframed and framed sizes
- **WHEN** sets are `overall` 40 × 30 × 2 cm and `framed` 52 × 42 × 4 cm with weight 2.5 kg
- **THEN** parsing succeeds

#### Scenario: Empty set
- **WHEN** a set has only `extent` and `unit`
- **THEN** parsing fails with an issue of code `required`

#### Scenario: Zero height
- **WHEN** a set has `height` 0
- **THEN** parsing fails with an issue of code `outOfRange`

#### Scenario: Repeated extent
- **WHEN** two sets have extent `framed`
- **THEN** parsing fails with an issue of code `duplicate`

### Requirement: Inscriptions and condition
Each inscription SHALL have `type` (`signature`, `date`, `title`, `dedication`, `monogram`, `stamp`, `label`,
`mark`, `editionNumber`, `other`) and MAY have `position`, `text` and `description`. `condition` MAY have `grade`
(`excellent`, `veryGood`, `good`, `fair`, `poor`), `notes`, `assessedOn` (EDTF) and `assessedBy`.

#### Scenario: Signed lower right
- **WHEN** an object has inscription `{ "type": "signature", "position": "lower right", "text": "J. Smith '26" }`
- **THEN** parsing succeeds

### Requirement: Images
Each image SHALL have `id` (UUID) and `uri` and MAY have `role` (`front`, `back`, `detail`, `signature`,
`inscription`, `framed`, `sideView`, `installation`, `inSitu`, `progress`, `study`, `hangingHardware`, `other`),
`isPrimary`, `mediaType` (`image/...`), `sha256` (64 lowercase hex), `widthPx`, `heightPx`, `capturedAt` (RFC 3339),
`caption`, `altText`, `credit` and `visibility` (default private). At most one image per list SHALL be primary, and
image IDs SHALL be unique within a list.

#### Scenario: Two primary images
- **WHEN** two images in one list have `isPrimary` true
- **THEN** parsing fails with an issue of code `duplicate`

#### Scenario: Bad hash
- **WHEN** `sha256` is 63 characters or contains uppercase letters
- **THEN** parsing fails with an issue of code `invalidFormat`

### Requirement: Fetchable locations are safe
Image `uri` SHALL be an `https:` URL or a relative path whose segments are non-empty, are not `.` or `..`, and contain
only letters, digits, `.`, `_` and `-`. `websiteUrl`, link URLs, purchase link URLs and registry location URLs SHALL be
`https:` URLs. Other schemes (`http:`, `file:`, `data:`, `javascript:`) SHALL be rejected.

#### Scenario: Relative asset path
- **WHEN** an image `uri` is `assets/2026-0042/front.jpg`
- **THEN** parsing succeeds

#### Scenario: Path traversal
- **WHEN** an image `uri` is `../../.ssh/id_ed25519`, `/etc/passwd` or `C:\photos\a.jpg`
- **THEN** parsing fails with an issue of code `invalidFormat` at that `uri`

#### Scenario: Insecure or local scheme
- **WHEN** an image `uri` is `http://example.org/a.jpg` or `file:///tmp/a.jpg`
- **THEN** parsing fails with an issue of code `invalidFormat`

### Requirement: Historical dates use an EDTF subset
Fields typed as EDTF SHALL accept: `YYYY`, `YYYY-MM`, `YYYY-MM-DD`; a final qualifier `?`, `~` or `%`; unspecified
rightmost digits `YYYX`, `YYXX`, `YYYY-XX`, `YYYY-MM-XX`, `YYYY-XX-XX`; and intervals `A/B` where each side is such a
date, `..` (open) or empty (unknown), but not both non-dates. Dates SHALL be real calendar dates, and an interval's start
SHALL NOT be later than its end. Times, seasons, negative years and `Y`-prefixed years SHALL be rejected.
`parseEdtf` SHALL return the precision, qualifier and the earliest and latest calendar days covered.

#### Scenario: Circa
- **WHEN** a date is `1985~`
- **THEN** it is accepted as an approximate year covering 1985-01-01 to 1985-12-31

#### Scenario: Decade
- **WHEN** a date is `198X`
- **THEN** it is accepted, covering 1980-01-01 to 1989-12-31

#### Scenario: Impossible day
- **WHEN** a date is `2026-02-29`
- **THEN** it is rejected, while `2024-02-29` is accepted

#### Scenario: Reversed interval
- **WHEN** a date is `2026/2025`
- **THEN** it is rejected with code `inconsistent`

#### Scenario: Both ends unknown
- **WHEN** a date is `/` or `../..`
- **THEN** it is rejected

### Requirement: Money
Money SHALL be `{ amount, currency }` where `amount` is a decimal string of digits with no leading zeros (except a
single `0`), an optional fractional part of 1–4 digits and at most 15 integer digits, and `currency` is three uppercase
letters.

#### Scenario: Valid price
- **WHEN** a price is `{ "amount": "1250.00", "currency": "USD" }`
- **THEN** parsing succeeds

#### Scenario: Formatted price
- **WHEN** an amount is `$1,250`, `01250`, `-5` or the number `1250`
- **THEN** parsing fails at the amount path

### Requirement: Listing record
A listing SHALL have `objectRef` and `status` (`available`, `reserved`, `sold`, `notForSale`, `withdrawn`) and MAY
have `seller` (`name` and/or `creatorRef`), `sellerRole` (`creator`, `owner`, `consignee`, `agent`), `price`,
`priceDisplay` (`shown`, `onRequest`, `hidden`), `priceIncludesTax`, `identifiers`, `purchaseLinks` (`platform`,
https `url`, optional `label`; each URL at most once) and `shipping` (a package dimension set and `packaging` of `tube`,
`box`, `crate`, `envelope` or `other`).

#### Scenario: Consigned work at a gallery
- **WHEN** a listing has status `available`, `sellerRole` `consignee`, a price and a `sku` identifier
- **THEN** parsing succeeds

#### Scenario: Repeated purchase link
- **WHEN** two purchase links have the same URL
- **THEN** parsing fails with an issue of code `duplicate` at the second link's `url`

### Requirement: Transfer record
A transfer SHALL have `objectRef`, `transferType` (`sale`, `gift`, `donation`, `return`, `exchange`, `inheritance`,
`other`) and `status` (`pending`, `completed`, `cancelled`, `refunded`) and MAY have `date` (EDTF), `price`,
`priceIncludes` (`shipping`, `tax` booleans), `channel`, `listingRef`, `fromParty`, `toParty` (each `name` and/or
`creatorRef`) and `identifiers`.

#### Scenario: Recorded sale
- **WHEN** a transfer is a completed sale dated `2026-12-05` for 450.00 USD through `square`
- **THEN** parsing succeeds

#### Scenario: Party needs a name or a reference
- **WHEN** `toParty` is an empty object
- **THEN** parsing fails with an issue of code `required`

### Requirement: Record references
A reference SHALL be `{ id, registryId?, url? }` with a UUID `id`, an optional UUID `registryId` (absent means the
same registry) and an optional https `url` used as a location hint.

#### Scenario: Reference into another registry
- **WHEN** a physical object's `workRef` has an `id`, a different `registryId` and a `url`
- **THEN** parsing succeeds

### Requirement: Extensions
`extensions` SHALL map dotted namespaces (lowercase segments, at least two, e.g. `org.artdomestique.consignment`) to
JSON values, with at most 20 namespaces, nesting depth at most 10, at most 10,000 values (every object, array and scalar counted) and at most 32 KiB per
serialized value, and no object key named `__proto__`, `constructor` or `prototype` at any depth (anywhere in a record).

#### Scenario: Gallery extension
- **WHEN** a listing has `extensions` `{ "org.artdomestique.consignment": { "commissionPercent": 40 } }`
- **THEN** parsing succeeds

#### Scenario: Prototype key
- **WHEN** an extension value contains a key `__proto__`
- **THEN** parsing fails with an issue of code `invalidValue`

#### Scenario: Bare namespace
- **WHEN** an extension namespace is `consignment`
- **THEN** parsing fails with an issue of code `invalidFormat`

