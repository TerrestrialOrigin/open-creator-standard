# Test plan — add-open-creator-standard

Layers (design D12): **U** = unit (Vitest, `src/**/*.test.ts`, pure functions, no mocks needed); **I** = integration
(Vitest, `test/integration/`, Ajv and the built package, zero mocks). **E2E does not apply**: this change has no user
interface, service or user-facing workflow.

Paths are relative to `packages/open-creator-standard/`.

## artwork-record-model

| Scenario | Layer | Test file |
|---|---|---|
| Known record type accepted | U | `src/validation/parseRecord.test.ts` |
| Reserved or unknown record type rejected | U | `src/validation/parseRecord.test.ts` |
| Missing envelope field | U | `src/records/envelope.test.ts` |
| Update time before creation time | U | `src/records/envelope.test.ts` |
| Offsets compared as instants | U | `src/records/envelope.test.ts` |
| Minimal creative work / physical object | U + I | `src/records/creativeWork.test.ts`, `src/records/physicalObject.test.ts`; `examples/0.2/minimal-*.json` in `test/integration/jsonSchemaAjv.test.ts` |
| Creative work without creators | U | `src/records/creativeWork.test.ts` |
| Unknown field / unknown nested field | U + I | `src/records/physicalObject.test.ts`; fixture `unknown-field.json` (structural) |
| Control character / line breaks / whitespace-only / over-long / line separator in a description | U | `src/common/text.test.ts` |
| Too many identifiers (bounded lists and values, timestamp length) | U | `src/records/creativeWork.test.ts`, `src/common/primitives.test.ts` |
| Creator with personal fields; contact details rejected; death before birth | U + I | `src/records/creator.test.ts`; code-only fixture `death-before-birth.json` |
| Two canonical locations; repeated location URL | U + I | `src/records/registry.test.ts`; code-only fixtures `two-canonical-locations.json`, `duplicate-location-url.json` |
| Work in progress; secondary-market attribution; unknown work type; duplicate list entries | U | `src/records/creativeWork.test.ts` |
| Gallery intake minimum plus label fields | U + I | `src/records/physicalObject.test.ts`; `examples/0.2/gallery-intake-object.json` |
| Numbered print; number above size; numbered unique work | U + I | `src/records/physicalObject.test.ts`; code-only fixture `edition-number-above-size.json` |
| Unframed and framed sizes; empty set; zero height; repeated extent | U + I | `src/common/measurements.test.ts`; code-only fixture `duplicate-extent.json`; structural fixture `zero-height.json` |
| Signed lower right | U | `src/records/physicalObject.test.ts` |
| Two primary images; bad hash | U | `src/common/images.test.ts` |
| Relative asset path; path traversal; insecure or local scheme | U + I | `src/common/uri.test.ts`; structural fixture `image-path-traversal.json` |
| Circa; decade; impossible day; reversed interval; both ends unknown | U + I | `src/edtf/parseEdtf.test.ts`; code-only fixtures `impossible-date.json`, `reversed-interval.json` |
| Valid price; formatted price | U | `src/common/money.test.ts` |
| Consigned work at a gallery; repeated purchase link | U + I | `src/records/listing.test.ts`; `examples/0.2/gallery-listing.json`; code-only fixture `duplicate-purchase-link.json` |
| Recorded sale; party needs a name or a reference | U | `src/records/transfer.test.ts` |
| Reference into another registry | U | `src/common/references.test.ts` |
| Gallery extension; prototype key; bare namespace | U + I | `src/common/extensions.test.ts`; code-only fixture `extension-proto-key.json` |

## artwork-identifiers

| Scenario | Layer | Test file |
|---|---|---|
| Uppercase UUID | U | `src/common/primitives.test.ts` |
| Default generator (1,000 distinct valid IDs) | U | `src/factory/seams.test.ts` |
| Two parties' SKUs; other without label; bad GTIN check digit; padded value | U + I | `src/common/identifiers.test.ts`; code-only fixture `gtin-bad-check-digit.json` |
| Formatting a SKU; ambiguous prefix letter; check digit detects a typo | U | `src/sku/sku.test.ts` |
| Hand-typed SKU; SKU type stays open | U | `src/sku/sku.test.ts`, `src/common/identifiers.test.ts` |

## record-validation

| Scenario | Layer | Test file |
|---|---|---|
| Non-object input; all problems reported | U | `src/validation/parseRecord.test.ts` |
| Path formatting; missing versus wrong type | U | `src/validation/issues.test.ts` |
| Listing errors stay listing errors | U | `src/validation/parseRecord.test.ts` |
| Newer version; patch version | U | `src/validation/parseRecord.test.ts` |
| Oversized input; malformed JSON | U | `src/validation/parseRecordJson.test.ts` |
| Consistent set; object pointing at a creator; external reference (+ duplicate IDs, dangling) | U + I | `src/validation/checkReferences.test.ts`; `test/integration/examples.test.ts` (all examples together resolve) |
| Deterministic creation; identity cannot be changed; invalid change (+ revision chain) | U | `src/factory/recordFactory.test.ts` |
| Built package entry points work by name | I | `test/integration/packageExports.test.ts` |

## public-disclosure

| Scenario | Layer | Test file |
|---|---|---|
| Default record; mixed images | U | `src/disclosure/toPublicRecord.test.ts` |
| Unclassified field cannot exist | static (type-check) | `src/disclosure/disclosureTables.ts` (typed `DisclosureTable<Fields>`, a mapped type over every key); verified by `npm run typecheck` |
| Output stays inside the allowlist | U | `src/disclosure/toPublicRecord.test.ts` (fully populated record per type, all opt-ins) |
| Prices off by default; price on request | U | `src/disclosure/toPublicRecord.test.ts` |
| Buyer never published; location never published | U | `src/disclosure/toPublicRecord.test.ts` |
| Private collector reselling; gallery on consignment (seller rule) | U | `src/disclosure/toPublicRecord.test.ts` |
| SPEC.md field tables agree with the disclosure tables and the schemas' `required` lists | I | `test/integration/specConsistency.test.ts` |
| Round trip (public output parses) | U + I | `src/disclosure/toPublicRecord.test.ts` (fully populated record of every type); `test/integration/examples.test.ts` (every example, forced public, with and without opt-ins, through the built package) |
| Corrupt record (invalid input reported) | U | `src/disclosure/toPublicRecord.test.ts` |
| Input unchanged | U | `src/disclosure/toPublicRecord.test.ts` |

## json-schema-export

| Scenario | Layer | Test file |
|---|---|---|
| Files compile in an independent validator | I | `test/integration/jsonSchemaAjv.test.ts` |
| Examples validate | I | `test/integration/jsonSchemaAjv.test.ts` |
| Structural fixture rejected by both | I | `test/integration/jsonSchemaAjv.test.ts` (`test/integration/fixtures/structural/`) |
| Code-only fixture documented (Ajv accepts, Zod rejects, listed in SPEC.md) | I | `test/integration/jsonSchemaAjv.test.ts` (`test/integration/fixtures/code-only/`, reads SPEC.md's code-only list) |
| Schema changed without regenerating | U + I | `scripts/lib/schemaDrift.test.ts` (drift logic with an in-memory directory); `test/integration/schemaDrift.test.ts` (the real check script on a temporary copy: exit codes and file names) |

## Mutation check (GATE 2b)

Every refinement (code-only rule) has a fixture or unit case that only that refinement rejects, so deleting the
refinement turns exactly that case red. The disclosure allowlist is checked from the output side (no unexpected keys),
so a field accidentally classified public fails the "output stays inside the allowlist" test.

## Order of execution (final ladder, run once)

1. Static: `npm run typecheck` (includes tests), `npm run lint`, `npm run build`, `npm run check:schema`.
2. Unit: `npm run test:unit`.
3. Integration (only if unit is green): `npm run test:integration`.
