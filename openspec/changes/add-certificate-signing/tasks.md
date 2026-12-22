## 1. Version 0.3 and dependencies

- [ ] 1.1 Add `@noble/ed25519`, `@noble/hashes`, `@scure/base` and `canonicalize` at exact latest versions; confirm licenses and zero transitive dependencies
- [ ] 1.2 Bump `SPEC_VERSION` to `0.3.0`, the version pattern and supported series; move `schema/0.2` → `schema/0.3` and `examples/0.2` → `examples/0.3`; update package `exports`, the drift-check directory and the JSON Schema `$id` prefix
- [ ] 1.3 Bump every example and fixture to `0.3.0`; add `CHANGELOG.md` with the 0.2 → 0.3 changes
- [ ] 1.4 Remove `certificate` from `RESERVED_RECORD_TYPES`; add vocabularies: attestation types, binding methods, certificate statuses, status reasons, result states, statusUnavailable reasons, warnings

## 2. Signing building blocks (`src/signing/`)

- [ ] 2.1 `canonicalJson` (wrapping `canonicalize`) and `recordDigest`
- [ ] 2.2 base58btc helpers and Multikey encode/decode with prefix, length and small-order checks
- [ ] 2.3 `Signer` and `SignatureVerifier` interfaces; `createEd25519Signer` and `nobleSignatureVerifier` (strict, `zip215: false`)
- [ ] 2.4 Proof schema (`DataIntegrityProof`, `eddsa-jcs-2022`, single object) and `createProof` / `verifyProof` per vc-di-eddsa §3.3
- [ ] 2.5 Signable-profile checks (ASCII keys, well-formed NFC strings, bounded numbers, no empty objects) as a reusable refinement with path-precise issues
- [ ] 2.6 `KeyResolver` / `KeyResolution` types, `checkKeyAuthority`, and the pure `didKeyResolver`
- [ ] 2.7 DID syntax schema (shared by `creator.did`, `issuer.did` and verification methods)

## 3. Records

- [ ] 3.1 `certificate` record schema with the work snapshot (reusing v0.2 value schemas), images with hashes, binding, replaces, issuer, attestation, and the code-only rules (issuer credited, `issuedAt` = `proof.created`, `updatedAt` = `createdAt`, no self-replacement, canonical number)
- [ ] 3.2 `certificateStatusList` record schema with entries and its rules (public visibility, `validUntil` after `issuedAt`, `replacedBy` iff replaced, unique certificates, 10,000 cap)
- [ ] 3.3 Add optional `did` to `creator`
- [ ] 3.4 Register both types in `recordSchemas.ts`, the parsers and the record-type union; descriptions for JSON Schema

## 4. Certificate numbers

- [ ] 4.1 Crockford base32 alphabet, Luhn mod 32 check symbol, `generateCertificateNumber` (injected `RandomSource`), `isValidCertificateNumber`, `normalizeCertificateNumber`

## 5. Issuing and verifying (`src/certificates/`)

- [ ] 5.1 `issueCertificate` (NFC normalization, envelope, number with collision retry, validate, sign, self-verify, optional key-authority check)
- [ ] 5.2 `checkStatusListSuccession` and `issueStatusList`
- [ ] 5.3 `verifyRecordProof` and `verifyCertificate` with the fixed check order, result states, reasons, warnings and `statusAsOf`
- [ ] 5.4 `findConflictingCertificates`
- [ ] 5.5 `createRecord` / `updateRecord` refuse the signed types

## 6. Validation, references and disclosure

- [ ] 6.1 Duplicate-key scanner for JSON text (unescaped key comparison, nested objects, bounded by size and depth) wired into `parseRecordJson`
- [ ] 6.2 `checkReferences`: new reference sites and the `inconsistentReference` code
- [ ] 6.3 Disclosure tables for the signed types (all public) and the whole-or-nothing rule in `toPublicRecord`

## 7. JSON Schema, examples, vectors and documentation

- [ ] 7.1 Generate `schema/0.3/` including the two new files; Ajv strict compile
- [ ] 7.2 Signed examples (artist certificate, edition-print certificate, minimal certificate, status list with revoked, replaced and suspended entries) made with the published test-only key by a generator script
- [ ] 7.3 `test-vectors/0.3/` with a manifest of expected results, made by the same generator script, plus the W3C B.3 vector
- [ ] 7.4 SPEC.md: signing (§ new), certificates, status lists, certificate numbers, verification order and wording rules, key custody, timestamps digest, code-only table rows with fixtures, version 0.3
- [ ] 7.5 README API contract for the new exports; `ThreatModel.md` T11–T21; AGENTS.md if scripts change

## 8. Tests (written during implementation, executed only in group 9)

- [ ] 8.1 Unit tests per test-plan.md: `src/signing/**`, `src/records/certificate*.test.ts`, `src/certificateNumber/**`, `src/certificates/**`, duplicate keys, factory refusal, disclosure
- [ ] 8.2 Integration tests: test vectors and their drift, signed examples end to end, new structural and code-only fixtures, Ajv parity, SPEC consistency for the new types
- [ ] 8.3 Shared builders for signed records in `src/testSupport/` (test signer, test DID, drafts), reused by unit and integration tests

## 9. Testing & Verification

- [ ] 9.1 `/opsx:verify` and fix every finding
- [ ] 9.2 Static pass: build, typecheck (incl. tests), lint, schema drift check
- [ ] 9.3 Unit layer green (0 failed, 0 skipped)
- [ ] 9.4 Integration layer green (0 failed, 0 skipped)
- [ ] 9.5 Mutation check per test-plan.md, confirm red, restore
- [ ] 9.6 Update `ThreatModel.md`, AGENTS.md and design.md deviations if anything changed
