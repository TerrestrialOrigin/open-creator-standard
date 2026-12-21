# Open Creator Standard 0.2

**Status:** draft. **Version:** 0.2.0. **Machine-readable schemas:** `schema/0.2/` (JSON Schema draft 2020-12).

The Open Creator Standard (OCS) describes creative works as JSON records, starting with original visual art. One set of
records serves an artist's own registry, a gallery's inventory intake, listings on sales channels and the record of a
sale. The standard is independent of any app, database or service: anyone can write and check OCS records with the JSON
Schema files and this document alone.

The key words MUST, MUST NOT, SHOULD and MAY are used as in RFC 2119.

## 1. Records

An OCS document is one JSON object, a **record**. Every record has a `recordType`:

| `recordType` | What it describes |
|---|---|
| `creator` | A person, organization or collective that creates, sells or holds works. |
| `registry` | A collection of records kept by one owner: an artist's registry, a gallery's inventory, a collector's catalogue. |
| `creativeWork` | The intellectual creation, independent of any physical object that embodies it. |
| `physicalObject` | One physical object embodying a work: an original, or one copy of an edition. |
| `listing` | One seller's offer of one object: availability, asking price, purchase links and the seller's own SKUs. |
| `transfer` | One change of hands of an object: a sale, gift, donation, return or similar. |

`certificate`, `digitalObject`, `holding` and `relationship` are reserved for later versions and MUST be rejected in 0.2.

Records point at each other with **references** (§3.6): an object points at its work (`workRef`), a listing and a
transfer point at an object (`objectRef`), a work credits creators (`creators[].creatorRef`). A gallery that sells an
artist's object creates its *own* listing pointing at the artist's object instead of editing the artist's records.

Records MUST NOT contain fields this document does not define, at any depth. Additional data goes in `extensions` (§4).

## 2. Common envelope

Every record carries these fields.

| Field | Type | Required | Public |
|---|---|---|---|
| `specVersion` | `0.2.<patch>`, e.g. `0.2.0` | yes | public |
| `recordType` | one of §1 | yes | public |
| `id` | UUID (§3.1) | yes | public |
| `createdAt` | timestamp (§3.2) | yes | public |
| `updatedAt` | timestamp; not earlier than `createdAt` | yes | public |
| `originRegistryId` | UUID of the registry where the record was first created | no | public |
| `revision` | `{ id: UUID, number: 1…, previousId?: UUID }` | no | public |
| `visibility` | `private` (default) or `public` | no | public |
| `privateNotes` | multi-line text | no | **never** |
| `extensions` | §4 | no | **never** |

The "Public" column gives the field's disclosure class (§5): `public`, an opt-in category, or **never**.

## 3. Value formats

### 3.1 Identifiers of records

`id` and every reference `id` are lowercase canonical UUIDs (RFC 9562, any version 1–8, RFC variant), e.g.
`0b9e6a3c-1f2d-4c8e-9a7b-3d2e1f0a9b8c`. New ids SHOULD be random version 4 UUIDs from a cryptographically secure
generator. Ids are permanent: they never change and are never reused.

### 3.2 Timestamps and dates

- **Timestamps** (`createdAt`, `updatedAt`, image `capturedAt`) are RFC 3339 date-times with `Z` or a numeric offset,
  e.g. `2026-12-19T18:00:00Z`, at most 64 characters. They are compared as instants.
- **Historical dates** (creation dates, life dates, transfer dates, condition assessments) use a subset of the Extended
  Date/Time Format (EDTF, ISO 8601-2), at most 25 characters:

| Form | Example | Meaning |
|---|---|---|
| Year, month, day | `1985`, `1985-04`, `1985-04-12` | At that precision |
| Uncertain | `1985?` | Possibly 1985 |
| Approximate | `1985~` | Circa 1985 |
| Both | `1985%` | Possibly circa 1985 |
| Unspecified digits | `198X`, `19XX`, `1985-XX`, `1985-04-XX`, `1985-XX-XX` | Some decade, century, month or day |
| Interval | `2025-11/2026-01`, `1985/..` (open end), `../1990`, `1985/` (unknown end) | From–to |

  Dates MUST exist in the calendar (`2026-02-29` is invalid; leap years follow the Gregorian rule). An interval's start
  MUST NOT be after its end. At most one end of an interval may be open or unknown.

### 3.3 Text

- **Single-line text** has at least one visible character and no control characters (U+0000–U+001F, U+007F) or line
  and paragraph separators (U+2028, U+2029).
- **Multi-line text** (`description`, `biography`, `privateNotes`, `provenance`, `exhibitionHistory`, `literature`,
  condition `notes`, inscription `text` and `description`) also allows tab, line feed and carriage return — but still
  not U+2028 or U+2029.
- All text is **plain text**. Consumers MUST NOT interpret it as HTML or Markdown without escaping.
- Lengths are counted in Unicode code points. Text is at most 200 code points, except:
  - titles and alternate titles: 500;
  - statements: 1,000 — `medium`, `creatorDisplay`, creation `display`, `copyrightNotice`, dimensions `display`, image
    `caption` and `altText`, framing `description`, inscription `text` and `description`;
  - purchase link `platform` and transfer `channel`: 100;
  - other multi-line text: 20,000.
- Lists of strings (`subjects`, `styles`, `keywords`, `colors`, `materials`, `techniques`, `alternateNames`) hold 1–50
  entries (`colors` 1–20), each at most 200 code points, with no exact duplicates.

### 3.4 Locations and URIs

- **Fetchable locations** (website, links, purchase links, registry locations) MUST be `https:` URLs without
  credentials (`user@`), at most 2,000 characters.
- **Image locations** are an `https:` URL or a **safe relative path** inside the registry: segments of letters, digits,
  `.`, `_` and `-`, each starting with a letter, digit or underscore — no `..`, no leading `/` or `.`, no backslash, no
  scheme, no percent-encoding. Example: `assets/2026-0042/front.jpg`.
- **Name URIs** (license `uri`, identifiers of type `uri`) are never fetched by the standard and may be `http:`,
  `https:` or `urn:`.
- A valid `https:` URL can still point at an internal address. Software that fetches a location from a record MUST check
  it at fetch time: resolve the host and refuse loopback, private and link-local addresses, follow no redirects to such
  addresses, and cap the response size.

### 3.5 Money

`{ "amount": "1250.00", "currency": "USD" }`. `amount` is a non-negative decimal **string** (no symbols, separators or
leading zeros; at most 15 integer digits and 4 decimals) so no floating-point rounding can occur. `currency` is three
uppercase letters (ISO 4217).

### 3.6 References and parties

- **Reference:** `{ id, registryId?, url? }`. Without `registryId` the target is in the same registry. With a
  `registryId`, the target lives in that registry and `url` (https) is a hint where to find it.
- **Party:** `{ name?, creatorRef? }` with at least one of the two.

### 3.7 Identifiers

`{ type, value, label?, assigner? }`. `type` is one of `catalogueNumber`, `inventoryNumber`, `sku`, `gtin`,
`catalogueRaisonne`, `accessionNumber`, `uri`, `other`. `value` is single-line text without leading or trailing
whitespace, at most 200 characters. `assigner` is the party that assigned it, so the same object can carry an artist's
catalogue number, a gallery's inventory number and two sellers' SKUs side by side. `label` is required for `other`.
`gtin` values are 8, 12, 13 or 14 digits with a valid check digit. `uri` values are name URIs. A list holds at most 50
identifiers, and each type/value pair appears once. The `sku` type accepts any value; see §6 for the recommended format.

### 3.8 Images

`{ id, uri, role?, isPrimary?, mediaType?, sha256?, widthPx?, heightPx?, capturedAt?, caption?, altText?, credit?,
visibility? }`. `role` is one of `front`, `back`, `detail`, `signature`, `inscription`, `framed`, `sideView`,
`installation`, `inSitu`, `progress`, `study`, `hangingHardware`, `other`. `mediaType` is `image/…`; `sha256` is 64
lowercase hex digits. Images are **private unless `visibility` is `public`**. A list holds at most 100 images with unique
`id`s, and at most one is primary.

### 3.9 Dimensions

```json
{ "display": "12 × 16 in (framed 15 × 19 in)",
  "sets": [ { "extent": "overall", "unit": "in", "height": 12, "width": 16, "depth": 0.75 },
            { "extent": "framed", "unit": "in", "height": 15, "width": 19, "weight": { "value": 4.2, "unit": "lb" } } ] }
```

`display` is the size as printed on a label; `sets` are measurements. At least one of the two is present. Each set has an
`extent` (`overall`, `framed`, `image`, `sheet`, `platemark`, `mount`; each at most once), a `unit` (`mm`, `cm`, `m`,
`in`, `ft`), an optional `qualifier` (`approximate`, `sight`, `maximum`, `variable`) and at least one of `height`,
`width`, `depth`, `diameter` (positive numbers ≤ 100,000) or `weight` (`{ value, unit }`, units `g`, `kg`, `oz`, `lb`).

## 4. Extensions

`extensions` maps a namespace to any JSON value. Namespaces are dotted lowercase names with at least two segments that
the author controls, e.g. `org.artdomestique.consignment`. Limits: at most 20 namespaces; each value nested at most 10
levels, holding at most 10,000 values (every object, array and scalar counts, the outermost one included), and at most
32 KiB as JSON. Keys named `__proto__`, `constructor` or `prototype` are not
allowed anywhere in a record. Extensions are never published (§5). Commission and consignment terms, sync state, channel
ids and similar app data belong here.

## 5. Disclosure

Records are **private by default**. A record is published only when `visibility` is `public`, and its public version
is built from an **allowlist**: every field has one disclosure class, and only `public` fields — plus fields in opt-in
categories the publisher enables — are copied.

| Class | Meaning |
|---|---|
| `public` | Copied into the public version. |
| `public` (images) | Copied, keeping only images whose own `visibility` is `public`. |
| `public` (business sellers) | Listing `seller`: copied only when `sellerRole` is `creator`, `consignee` or `agent`. An `owner` may be a private person, so an owner (or a missing role) is never named. |
| opt-in: `prices`, `sales`, `purchaseLinks`, `condition`, `provenance` | Copied only when the publisher enables the category. |
| **never** | Never copied, whatever the options. |

A listing price is never published when `priceDisplay` is `onRequest` or `hidden`, even with `prices` enabled. A public
version is itself a valid record; an invalid record is not published at all. Implementations MUST classify every field; a field without a classification MUST NOT
be published.

## 6. Checkout-safe SKUs (recommended)

For SKUs that are typed by hand and scanned at a point of sale, the standard recommends: a prefix of 2–4 letters from
`ABCDEFGHJKMNPQRSTVWXYZ` (no `I`, `L`, `O`, `U`, which look like digits or other letters), a 7-digit zero-padded serial,
and one Luhn check digit over the serial, e.g. `JS00004275` (prefix `JS`, serial 427, check digit 5). Serials start at 1. These SKUs are
upper case and have no separators, so a printed barcode, a hand-typed value and a POS lookup always agree. When reading
hand-typed input, implementations SHOULD remove spaces, hyphens and dashes, upper-case it, and read `O` as `0` and `I`
or `L` as `1` (safe, because the prefix alphabet has none of these letters). Allocating serials needs persistent state and is up to the app (allocate atomically so two devices never
issue the same serial). SKUs live on a seller's **listing**, never as the record id. SKUs and barcodes are identifiers, not secrets or access
controls: anyone can read a label, so any change to inventory must be authorized by the app.

## 7. Record types

Required fields are marked **yes**. Every other field is optional. The envelope fields of §2 are not repeated.

### 7.1 `creator`

| Field | Type | Required | Public |
|---|---|---|---|
| `name` | single-line text | **yes** | public |
| `sortName` | single-line text, e.g. "Smith, Jane" | no | public |
| `alternateNames` | list of strings | no | public |
| `kind` | `person`, `organization`, `collective` | no | public |
| `birthDate`, `deathDate` | EDTF; death not before birth | no | public |
| `nationality`, `basedIn` | single-line text | no | public |
| `biography` | multi-line text | no | public |
| `websiteUrl` | https URL | no | public |
| `links` | 1–20 × `{ url, label? }` | no | public |
| `identifiers` | §3.7 | no | public |

Contact details, postal addresses, tax and payment data are deliberately not part of the standard.

### 7.2 `registry`

| Field | Type | Required | Public |
|---|---|---|---|
| `name` | single-line text | **yes** | public |
| `description` | multi-line text | no | public |
| `ownerRef` | reference to a creator | no | public |
| `locations` | 1–10 × `{ url, role: canonical \| mirror }`; unique URLs; at most one canonical | no | public |

### 7.3 `creativeWork`

| Field | Type | Required | Public |
|---|---|---|---|
| `title` | single-line text, ≤ 500 | **yes** | public |
| `creators` | 1–50 × `{ name, creatorRef?, role?, attribution?, extent? }` | **yes** (≥ 1) | public |
| `alternateTitles` | 1–20 × `{ title, type?, language? }` | no | public |
| `creatorDisplay` | statement, e.g. "Jane Smith and studio" | no | public |
| `workType` | `painting`, `drawing`, `print`, `photograph`, `sculpture`, `mixedMedia`, `collage`, `textile`, `ceramics`, `glass`, `jewelry`, `installation`, `digitalArt`, `video`, `other` | no | public |
| `workTypeLabel` | single-line text, a finer or local term | no | public |
| `creation` | `{ date?: EDTF, display?, place?, status?: inProgress \| completed \| abandoned }`, at least one | no | public |
| `description` | multi-line text | no | public |
| `subjects`, `styles`, `keywords`, `colors` | lists of strings | no | public |
| `series` | `{ name, position? }` | no | public |
| `identifiers` | §3.7 | no | public |
| `rights` | `{ copyrightNotice?, copyrightHolder?, license?: { uri, label? } }`, at least one | no | public |
| `images` | §3.8 | no | public (images) |

Creator `role`: `artist`, `author`, `photographer`, `printer`, `publisher`, `fabricator`, `designer`, `collaborator`,
`other`. `attribution` (Getty CDWA qualifiers): `by`, `attributedTo`, `formerlyAttributedTo`, `probablyBy`,
`possiblyBy`, `workshopOf`, `studioOf`, `assistantTo`, `pupilOf`, `associateOf`, `followerOf`, `circleOf`,
`schoolOf`, `styleOf`, `after`, `copyistOf`, `mannerOf`. Alternate title `type`: `former`, `translated`,
`descriptive`, `inscribed`, `other`; `language` is a BCP 47 tag.

### 7.4 `physicalObject`

| Field | Type | Required | Public |
|---|---|---|---|
| `workRef` | reference to a creative work | **yes** | public |
| `originality` | `original`, `reproduction` | no | public |
| `edition` | `{ type: unique \| limited \| open, size?, proofCount?, copyType?, copyNumber?, display? }` | no | public |
| `medium` | statement, e.g. "Acrylic on canvas" | no | public |
| `materials`, `techniques` | lists of strings | no | public |
| `support` | single-line text | no | public |
| `dimensions` | §3.9 | no | public |
| `framing` | `{ framed, description?, readyToHang? }` | no | public |
| `inscriptions` | 1–50 × `{ type, position?, text?, description? }` | no | public |
| `condition` | `{ grade?, notes?, assessedOn?: EDTF, assessedBy? }`, at least one | no | opt-in `condition` |
| `physicalState` | `intact`, `damaged`, `underRestoration`, `lost`, `stolen`, `destroyed` | no | opt-in `condition` |
| `provenance` | multi-line text | no | opt-in `provenance` |
| `exhibitionHistory`, `literature` | multi-line text | no | public |
| `location` | `{ name?, subLocation? }`, at least one | no | **never** |
| `identifiers` | §3.7 | no | public |
| `images` | §3.8 | no | public (images) |

Each copy of an edition is its own object. `edition.size` counts standard copies only; proofs are counted by
`proofCount`. A missing `copyType` means `standard`. `edition.display` (e.g. "AP 2/5") is at most 200 code points. A `unique` edition has no `size`, `proofCount` or `copyNumber`. A standard copy's `copyNumber` is at most
`size`. `copyType`: `standard`, `artistProof`, `printersProof`, `trialProof`, `horsCommerce`, `bonATirer`, `other`.
Inscription `type`: `signature`, `date`, `title`, `dedication`, `monogram`, `stamp`, `label`, `mark`, `editionNumber`,
`other` — "signed lower right" is `{ "type": "signature", "position": "lower right" }`. Condition `grade`:
`excellent`, `veryGood`, `good`, `fair`, `poor`.

### 7.5 `listing`

| Field | Type | Required | Public |
|---|---|---|---|
| `objectRef` | reference to a physical object | **yes** | public |
| `status` | `available`, `reserved`, `sold`, `notForSale`, `withdrawn` | **yes** | public |
| `seller` | party | no | public (business sellers) |
| `sellerRole` | `creator`, `owner`, `consignee`, `agent` | no | **never** |
| `price` | money | no | opt-in `prices` |
| `priceDisplay` | `shown`, `onRequest`, `hidden` | no | public |
| `priceIncludesTax` | boolean | no | opt-in `prices` |
| `identifiers` | §3.7; the seller's own SKUs | no | **never** |
| `purchaseLinks` | 1–20 × `{ platform, url, label? }`, unique URLs | no | opt-in `purchaseLinks` |
| `shipping` | `{ package?: { unit, height?, width?, depth?, weight? }, packaging?: tube \| box \| crate \| envelope \| other }` | no | **never** |

### 7.6 `transfer`

| Field | Type | Required | Public |
|---|---|---|---|
| `objectRef` | reference to a physical object | **yes** | public |
| `transferType` | `sale`, `gift`, `donation`, `return`, `exchange`, `inheritance`, `other` | **yes** | public |
| `status` | `pending`, `completed`, `cancelled`, `refunded` | **yes** | public |
| `date` | EDTF | no | opt-in `sales` |
| `price` | money | no | opt-in `sales` |
| `priceIncludes` | `{ shipping?, tax? }`, at least one | no | opt-in `sales` |
| `channel` | single-line text ≤ 100, e.g. "Square", "Etsy" | no | opt-in `sales` |
| `listingRef` | reference to a listing | no | **never** |
| `fromParty`, `toParty` | party | no | **never** |
| `identifiers` | §3.7, e.g. order numbers | no | **never** |

## 8. Validation

A record is **valid** when it satisfies the JSON Schema for its record type **and** every rule in the list below. The
JSON Schema files express every structural rule (types, required fields, unknown fields, patterns, enumerations,
lengths, counts, unique strings, "at least one of"). The rules below are not expressed in the generated schema — most
cannot be in JSON Schema, and a few could be only with constructs a later version may adopt — so validators MUST check
them in code. The reference validator in this package does both. Each rule has a conformance fixture that the JSON
Schema accepts and the reference validator rejects (`test/integration/fixtures/code-only/`).

<!-- code-only-rules:start -->
| Rule | Fixture |
|---|---|
| `updatedAt` is not earlier than `createdAt` | `updated-before-created.json` |
| EDTF dates exist in the calendar | `impossible-date.json` |
| An EDTF interval's start is not after its end | `reversed-interval.json` |
| A creator's `deathDate` is not earlier than `birthDate` | `death-before-birth.json` |
| An identifier of type `other` has a `label` | `other-identifier-without-label.json` |
| An identifier of type `uri` holds an `http:`, `https:` or `urn:` URI | `uri-identifier-bad-scheme.json` |
| An identifier of type `gtin` has 8, 12, 13 or 14 digits | `gtin-wrong-length.json` |
| An identifier of type `gtin` has a valid check digit | `gtin-bad-check-digit.json` |
| Each identifier type/value pair appears once in a list | `duplicate-identifier.json` |
| Image ids are unique within a list | `duplicate-image-id.json` |
| At most one image in a list is primary | `two-primary-images.json` |
| Each dimension extent appears once | `duplicate-extent.json` |
| A `unique` edition has no `size`, `proofCount` or `copyNumber` | `numbered-unique-edition.json` |
| A standard copy's `copyNumber` is not above the edition `size` | `edition-number-above-size.json` |
| Registry location URLs are unique | `duplicate-location-url.json` |
| At most one registry location is canonical | `two-canonical-locations.json` |
| Purchase link URLs are unique | `duplicate-purchase-link.json` |
| Extension values are nested at most 10 levels | `extension-too-deep.json` |
| Extension values hold at most 10,000 values, counting every object, array and scalar | `extension-too-many-values.json` |
| Extension values are at most 32 KiB as JSON | `extension-too-large.json` |
| No key named `__proto__`, `constructor` or `prototype` appears anywhere | `extension-proto-key.json` |
<!-- code-only-rules:end -->

Regular expressions in the schema files (`pattern`) use the ECMA-262 dialect that JSON Schema specifies, including
lookahead and `\uXXXX` escapes. Engines without lookahead (RE2, as in Go and Rust) need an ECMA-262-compatible regex
library to check them.

Validation checks a record's shape and internal consistency, not its truth. A valid record can still make false
claims, and an id is an identifier, not proof of authorship or ownership.

Across a set of records, consumers SHOULD also check that ids are unique and that references inside the same registry
resolve to a record of the expected type (`workRef` → `creativeWork`; `objectRef` → `physicalObject`; `listingRef` →
`listing`; `creatorRef` and `ownerRef` → `creator`). References into other registries are not resolved.

## 9. Versioning

`specVersion` is `MAJOR.MINOR.PATCH`, with a patch number of at most six digits. A validator for 0.2 accepts every
`0.2.<patch>` record and rejects other versions
with one clear error instead of field errors. Patch versions clarify text and fix the schema files; they never add or
remove fields or vocabulary values. Any new field or value means a new minor version (0.3). Until 1.0, minor versions
may change existing fields; such changes are listed in the changelog.

## 10. Conformance

- A **conforming record** is valid per §8.
- A **conforming validator** accepts every conforming record, rejects every record that breaks a rule in this document,
  and reports problems by path.
- A **conforming publisher** publishes only records whose `visibility` is `public`, builds the public version from the
  §5 allowlist, and never publishes a field classified **never**.
