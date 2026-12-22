# Test plan — add-certificate-signing

Layers (design D16):

- **U** = unit (Vitest, `src/**/*.test.ts` and `scripts/**/*.test.ts`).
- **I** = integration (Vitest, `test/integration/`, the built package, Ajv and real crypto, zero mocks on the tested
  path). `didKeyResolver` is a real resolver, not a mock.
- **E2E does not apply:** this change is a library with no UI or service. The verifier change owns browser tests.

Paths are relative to `packages/open-creator-standard/`. Shared builders for signed records (test signer, test DID,
certificate and status-list drafts) go in `src/testSupport/` and are reused, never copied.

## record-signing

| Scenario | Layer | Test file |
|---|---|---|
| Missing proof; proof set rejected; other cryptosuite rejected; malformed proof value | U + I | `src/signing/proofSchema.test.ts`; structural fixtures `certificate-proof-set.json`, `certificate-bad-cryptosuite.json` |
| W3C test vector | U + I | `src/signing/dataIntegrity.test.ts`; `test-vectors/0.3/w3c-b3.json` in `test/integration/testVectors.test.ts` |
| A changed field breaks the signature; a changed signing time breaks the signature | U + I | `src/signing/dataIntegrity.test.ts`; negative vectors `altered-title.json`, `altered-created.json` |
| Member order does not matter | U | `src/signing/dataIntegrity.test.ts` |
| Text not in NFC; exponent-form number; empty object; non-ASCII key | U + I | `src/signing/signableProfile.test.ts`; code-only fixtures `certificate-nfd-title.json`, `certificate-exponent-number.json`, `certificate-empty-object.json`, `certificate-non-ascii-key.json` |
| Multikey round trip; wrong prefix; small-order key | U | `src/signing/multikey.test.ts` |
| Verification method under another DID; key not listed for assertions; key cannot be resolved; did:key outside test mode | U | `src/certificates/verifyCertificate.test.ts`, `src/signing/keyResolution.test.ts` |
| Retired key; revoked key; signing time in the future | U | `src/certificates/verifyCertificate.test.ts` |
| Deterministic signature; signer key is not exposed | U | `src/certificates/issueCertificate.test.ts`, `src/signing/signers.test.ts` |
| Digest ignores member order; digest covers the proof | U | `src/signing/recordDigest.test.ts` |
| Every vector gives its stated result; vectors are up to date | I | `test/integration/testVectors.test.ts` |
| Canonical JSON matches RFC 8785 (supporting: cyberphone vectors, numbers, Unicode ordering) | U | `src/signing/canonicalJson.test.ts` |

## certificates

| Scenario | Layer | Test file |
|---|---|---|
| Minimal certificate; edition copy | U + I | `src/records/certificate.test.ts`; `examples/0.3/minimal-certificate.json`, `examples/0.3/edition-print-certificate.json` |
| Owner, price, private notes on a certificate | U + I | `src/records/certificate.test.ts`; structural fixture `certificate-with-owner.json` |
| Issuer not credited | U + I | `src/records/certificate.test.ts`; code-only fixture `certificate-issuer-not-credited.json` |
| Image without a hash | U | `src/records/certificate.test.ts` |
| Issue date differs from the proof; certificate replacing itself | U + I | `src/records/certificate.test.ts`; code-only fixtures `certificate-issued-at-mismatch.json`, `certificate-replaces-itself.json` |
| Update refused | U | `src/factory/recordFactory.test.ts` |
| NFC tag binding | U | `src/records/certificate.test.ts` |
| Issued certificate verifies; NFD input normalized; number collision avoided; unauthorized key | U | `src/certificates/issueCertificate.test.ts` |
| Re-issue without replacement; proper replacement | U | `src/certificates/findConflictingCertificates.test.ts` |
| Current; altered; revoked; replaced; suspended; no status list; expired status list; status list from another issuer (and from another registry); invalid structure | U + I | `src/certificates/verifyCertificate.test.ts`; the signed examples verified end to end in `test/integration/certificateVerification.test.ts` |
| Closed set of states | U | `src/certificates/verifyCertificate.test.ts` |

## certificate-status

| Scenario | Layer | Test file |
|---|---|---|
| Empty list; private status list; validity ends before issue | U + I | `src/records/certificateStatusList.test.ts`; `examples/0.3/artist-status-list.json`; code-only fixture `status-list-valid-until-before-issue.json` |
| Replaced without a replacement; replacement on a revoked entry; repeated certificate; unknown reason | U + I | `src/records/certificateStatusList.test.ts`; code-only fixtures `status-replaced-without-replacement.json`, `status-duplicate-certificate.json` |
| Revoked entry removed; sequence not increased; suspension lifted | U | `src/certificates/statusListSuccession.test.ts` |
| First list; attempt to un-revoke | U | `src/certificates/issueStatusList.test.ts` |

## artwork-record-model

| Scenario | Layer | Test file |
|---|---|---|
| Known record type accepted; certificate is a record type; reserved or unknown type rejected | U | `src/validation/parseRecord.test.ts` |
| Creator with a DID; malformed DID (other creator scenarios unchanged) | U | `src/records/creator.test.ts` |

## record-validation

| Scenario | Layer | Test file |
|---|---|---|
| Older, newer and patch versions | U | `src/validation/parseRecord.test.ts` |
| Duplicate key; duplicate key spelled with an escape (plus nested objects and arrays) | U + I | `src/validation/duplicateKeys.test.ts`, `src/validation/parseRecordJson.test.ts`; negative vector `duplicate-key.json` |
| Certificate for an object of another work; status entry for a missing certificate | U + I | `src/validation/checkReferences.test.ts`; `test/integration/examples.test.ts` (the example set stays reference-consistent) |
| Signed types refused by the factory | U | `src/factory/recordFactory.test.ts` |

## artwork-identifiers

| Scenario | Layer | Test file |
|---|---|---|
| Valid number; wrong check symbol; swapped neighbours (all adjacent pairs, exhaustively); deterministic generation | U | `src/certificateNumber/certificateNumber.test.ts` |
| Hand-typed number; letter O for zero; non-canonical number in a record | U | `src/certificateNumber/certificateNumber.test.ts`, `src/records/certificate.test.ts` |

## json-schema-export

| Scenario | Layer | Test file |
|---|---|---|
| Files compile in Ajv strict mode; examples validate | I | `test/integration/jsonSchemaAjv.test.ts` |
| Signature is not a structural rule | I | `test/integration/jsonSchemaAjv.test.ts` |
| Code-only table lists every code-only rule with a fixture | I | `test/integration/jsonSchemaAjv.test.ts` (existing cross-check, extended) |
| SPEC tables match disclosure tables and `required` for the new types | I | `test/integration/specConsistency.test.ts` |
| Drift check covers `schema/0.3/` | U + I | `scripts/lib/schemaDrift.test.ts`, `test/integration/schemaDrift.test.ts` |

## public-disclosure

| Scenario | Layer | Test file |
|---|---|---|
| Public certificate (deep-equal, still verifies); private certificate | U + I | `src/disclosure/toPublicRecord.test.ts`; `test/integration/certificateVerification.test.ts` |

## Mutation check (GATE 2b)

After the ladder is green, change each of these in turn, confirm at least one test goes red, then restore:

1. Make the status step return `current` without reading the list.
2. Remove the NFC rule from the signable profile.
3. Swap the two hashes in the `eddsa-jcs-2022` message.
4. Drop `wrongIssuer` handling so a list from any issuer counts.

## Order of execution (final ladder, run once)

1. `/opsx:verify`, then fix every finding.
2. Static pass: build, typecheck (incl. tests), lint, schema drift check.
3. Unit layer (`npm run test:unit`), logged to a file.
4. Integration layer (`npm run test:integration`), only when unit is green.
5. Mutation check.
