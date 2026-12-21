## Why

Two planned apps describe the same thing, an artwork: the artist's Creative Works Registry and a gallery inventory app
for consigned work (the Art Domestique use case, with iPad intake and Square checkout). If both gather the same
information in the same open format, a gallery can import an artist's record instead of retyping it, an artist can carry
SKUs from their registry to a Square checkout at an art show, and other developers can implement the format without our
apps. The product vision names this the Open Creator Standard (v0.2, successor to the experimental Open Artwork Registry
v0.1.0) and makes it the Stage 0 foundation. Every later feature (Git publishing, certificates, Square sync, provenance)
builds on it, so it comes first.

The v0.1.0 schema is not available on this machine, so v0.2 is defined fresh from the vision documents and from research
into what art-inventory software, museum cataloguing standards and sales channels collect.

## What Changes

- Set up the repository: git, an npm workspace root, strict TypeScript, type-aware ESLint, Vitest, OpenSpec, Modern Web
  Guidance files and a `validate` script.
- Add the package `@terrestrialorigin/open-creator-standard` (private until a license and publication are decided):
  - **Record types for v0.2:** `creator`, `registry`, `creativeWork`, `physicalObject`, `listing` and `transfer`. They
    share a common envelope (id, spec version, record type, timestamps, optional revision, origin registry, visibility,
    extensions).
  - **Shared value types:** UUIDs, RFC 3339 timestamps, an EDTF date subset for uncertain and approximate dates, typed
    measurements, money as a decimal string with a currency code, identifiers (type, value, assigner), images (role,
    location, hash, alt text) and record references that may point into other registries.
  - **Minimal required fields.** Only what identifies a record and its essential claim is required; every descriptive
    field is optional.
  - **A reference validator:** parse functions that never throw on bad input and return path-addressed issues; spec
    version handling; a referential-integrity checker for a set of records.
  - **Public projection:** an allowlist-based function that turns a record into its public form. Prices, sale details
    and purchase links are opt-in; buyer identity, location and private notes are never public.
  - **A record factory** with injectable ID generator and clock.
  - **A checkout-safe SKU formatter and validator** for internal SKUs printed as barcodes and typed at a POS.
  - **Generated JSON Schema** (draft 2020-12) files, committed, with a drift check.
  - Example records, a normative `SPEC.md` and a field-disclosure table.

## Capabilities

### New Capabilities

- `artwork-record-model`: the v0.2 record types, their fields, which fields are required, and the value formats (dates,
  measurements, money, images, references, extensions).
- `artwork-identifiers`: permanent UUIDs, the identifiers list (catalogue numbers, inventory numbers, SKUs) with their
  assigner, and the checkout-safe SKU format.
- `record-validation`: the parsing API, issue reporting, spec-version handling and referential-integrity checks across
  a set of records.
- `public-disclosure`: the rules and function that produce the public form of a record, and what may never be public.
- `json-schema-export`: the generated JSON Schema files, their identifiers and the drift check that keeps them in step
  with the TypeScript source.

### Modified Capabilities

None. This is the first change in the repository.

## Impact

- **Code:** new repository content only. Nothing existing changes. Terrestrial Core and RelayCast are not touched and do
  not consume this package yet.
- **Dependencies:** `zod` at runtime. Dev only: `typescript` 6.0.3 (typescript-eslint does not support TypeScript 7
  yet), `vitest`, `ajv` and `ajv-formats` (to prove the generated JSON Schema works in a non-TypeScript validator),
  `eslint`, `typescript-eslint` and `tsx`.
- **Services:** none. The package is a library; there is no dev stack, database, port or network access.
- **Later changes depend on this:** the registry app's storage, Git publishing and certificates, and the gallery app's
  intake and Square sync.
