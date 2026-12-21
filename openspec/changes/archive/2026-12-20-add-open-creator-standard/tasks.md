## 1. Repository setup

- [x] 1.1 Initialize git on `develop`, OpenSpec, Modern Web Guidance (`.mwgrc`, project plugin, `AGENTS.md` section)
- [x] 1.2 Root `package.json` (npm workspaces, scripts delegating to packages), `.gitignore`, `.nvmrc`
- [x] 1.3 `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), `eslint.config.js` (typescript-eslint strict type-checked)
- [x] 1.4 Package skeleton `packages/open-creator-standard` (`package.json` with exports, `tsconfig.json` covering source, tests and scripts, `tsconfig.build.json` for the build, `vitest.config.ts` with unit and integration projects)
- [x] 1.5 `scripts/validate-all.sh` and `npm run validate`

## 2. Shared value types

- [x] 2.1 Vocabularies (`as const` arrays for every enum) and `SPEC_VERSION`
- [x] 2.2 Text rules (single-line, multi-line, length limits, non-blank, control characters)
- [x] 2.3 UUID, RFC 3339 timestamp, BCP 47 language tag
- [x] 2.4 Safe locations (https URLs, safe relative paths) and name URIs (http/https/urn)
- [x] 2.5 Money
- [x] 2.6 Record references
- [x] 2.7 Identifiers (assigner, `other` label, GTIN check digit, uniqueness)
- [x] 2.8 Images (roles, hash, primary/ID uniqueness)
- [x] 2.9 Measurements (sets, units, weight, unique extent)
- [x] 2.10 Extensions (namespace pattern, limits, forbidden keys)
- [x] 2.11 EDTF parser (`parseEdtf`, bounds) and its schema wrapper

## 3. Record schemas

- [x] 3.1 Envelope (common fields, `updatedAt` ≥ `createdAt`)
- [x] 3.2 `creator` and `registry`
- [x] 3.3 `creativeWork`
- [x] 3.4 `physicalObject` (edition rules, inscriptions, condition, framing)
- [x] 3.5 `listing` and `transfer`
- [x] 3.6 Record-type map and exported TypeScript types

## 4. Validation API

- [x] 4.1 Issue vocabulary, mapping from the validation engine, `formatIssuePath`
- [x] 4.2 `parseRecord` (record-type dispatch, spec-version gate) and per-type parsers
- [x] 4.3 `parseRecordJson` (byte cap, malformed JSON)
- [x] 4.4 `checkReferences`

## 5. Factory, SKUs and disclosure

- [x] 5.1 `IdGenerator` and `Clock` seams with defaults
- [x] 5.2 `createRecord` and `updateRecord` (revision chain)
- [x] 5.3 SKU: `formatSku`, `isCheckoutSafeSku`, `normalizeSkuInput`, Luhn
- [x] 5.4 Disclosure classification tables (compile-time exhaustive) and `toPublicRecord`

## 6. JSON Schema, examples and documentation

- [x] 6.1 `buildJsonSchemas` and `scripts/generate-json-schema.ts`, `scripts/check-json-schema.ts`; generate `schema/0.2/`
- [x] 6.2 Example records `examples/0.2/` (artist registry painting, gallery intake, listing, sale, minimal records)
- [x] 6.3 Integration fixtures (structural and code-only)
- [x] 6.4 `SPEC.md` (normative format, field tables with disclosure classes, code-only rules list, versioning)
- [x] 6.5 Package `README.md` (API contract, usage)
- [x] 6.6 Package `index.ts` public exports

## 7. Tests (written during implementation, executed only in group 8)

- [x] 7.1 Unit tests per test-plan.md for shared value types and EDTF
- [x] 7.2 Unit tests for record schemas
- [x] 7.3 Unit tests for validation API, factory, SKUs and disclosure
- [x] 7.4 Integration tests: Ajv parity and examples, schema drift, built-package exports

## 8. Testing & Verification

- [x] 8.1 `/opsx:verify` and fix every finding
- [x] 8.2 Static pass: typecheck (incl. tests), lint, build, schema drift check
- [x] 8.3 Unit layer green (0 failed, 0 skipped)
- [x] 8.4 Integration layer green (0 failed, 0 skipped)
- [x] 8.5 Mutation spot-check: delete one refinement and one disclosure entry, confirm red, restore
- [x] 8.6 Update `ThreatModel.md` and `AGENTS.md` if anything changed; record accepted deviations in design.md
