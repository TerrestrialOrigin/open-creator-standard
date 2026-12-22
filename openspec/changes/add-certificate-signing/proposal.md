## Why

Artists need certificates of authenticity they can issue at a sale, and buyers need a way to check them that a forger
cannot fake. Paper certificates are trivially copied, the registry data is public, and the apps will be open source,
so a certificate is only worth something if anyone can check, without our service, that the artist really issued it
and has not since revoked it. The research (`docs/research/certificate-practice-research.md`,
`docs/research/certificate-signing-research.md`) shows that no existing product publishes an open, verifiable
certificate format, and that vendor-hosted certificates die with their vendor. The certificate verifier
(WordPress plugin, standalone app, hosted service) and the registry app both need this format first.

## What Changes

- **New record type `certificate`:** a signed snapshot of what the artist attests about one physical object (one
  original or one edition copy) on one date: the work's title, creators, date, medium, dimensions and edition, hashed
  photos, optional physical binding (label or tag), the certificate it replaces, and the issuer. Owner identity,
  price and location can never appear on a certificate.
- **New record type `certificateStatusList`:** one signed status document per registry, fetched whole, listing
  certificates that are revoked, replaced or suspended, with coarse reason codes and a `validUntil`. Revoked and
  replaced entries can never be removed in a later version of the list.
- **Signed records:** both new types carry an embedded W3C Data Integrity proof using the `eddsa-jcs-2022`
  cryptosuite (Ed25519 over RFC 8785 canonical JSON), implemented in the package and tested against the W3C test
  vector. Signed records must follow a "signable profile" (NFC text, bounded numbers, no empty objects, ASCII keys) so
  every implementation, in any language, produces the same bytes.
- **Issuer identity is a DID.** The proof names a key under the issuer's DID (`did:webvh` recommended, `did:web`
  allowed, `did:key` for tests only). The package defines the key-resolution interface and the rules a resolved key
  must meet; resolving DIDs over the network belongs to verifiers.
- **Verification:** `verifyCertificate` checks structure, signature, key authority and status in a fixed order and
  returns one of a closed set of result codes (current, revoked, replaced, suspended, altered, unknown signer, status
  unavailable, key retired or revoked). It never returns "authentic".
- **Issuing:** factory functions issue and sign certificates and next versions of the status list through injected
  `Signer`, clock, ID and random-number seams. Private keys never enter the package.
- **Certificate numbers:** short, random (not sequential), human-typable numbers with a check character, e.g.
  `JS-7K3M-9QX2-T`, with input normalization like SKUs.
- **Record digest** for trusted timestamps: the SHA-256 of a signed record's canonical form, so apps can anchor it
  with OpenTimestamps. Verifying timestamps is a later change.
- **BREAKING:** `specVersion` becomes `0.3.<patch>`; 0.2 records are rejected with one `unsupportedSpecVersion`
  issue, as SPEC §9 requires. JSON Schema files move to `schema/0.3/`.
- **BREAKING:** JSON text with a duplicate object key is now rejected (`duplicate` issue) instead of silently keeping
  the last value.
- `certificate` is no longer a reserved record type name; a package `CHANGELOG.md` lists the 0.2 → 0.3 changes.

## Capabilities

### New Capabilities

- `record-signing`: Data Integrity proofs (`eddsa-jcs-2022`), canonical JSON, the signable profile, Multikey keys,
  issuer DIDs, the key-resolution interface, key-authority rules and the record digest.
- `certificates`: the certificate record, issuing a certificate, and verifying one with its result codes.
- `certificate-status`: the signed per-registry status list, its statuses and reasons, and the rules between
  successive versions.

### Modified Capabilities

- `artwork-record-model`: eight record types instead of six; `certificate` leaves the reserved list.
- `record-validation`: spec version 0.3; duplicate keys rejected when parsing JSON text; reference checks cover
  certificates and status lists.
- `artwork-identifiers`: adds the certificate number format and its input normalization.
- `json-schema-export`: schema files for the new types, in `schema/0.3/`.
- `public-disclosure`: signed records are published whole or not at all.

## Impact

- **Code:** `packages/open-creator-standard`: new `src/signing/`, `src/records/certificate.ts`,
  `src/records/certificateStatusList.ts`, certificate-number module, verification and issuing functions; changes to
  version handling, `parseRecordJson`, `checkReferences`, disclosure tables, JSON Schema generation and the public
  exports.
- **Dependencies (new, runtime):** `@noble/ed25519` (Ed25519, audited, no dependencies), `@noble/hashes` (SHA-256),
  `@scure/base` (base58btc), `canonicalize` (RFC 8785, by the RFC's author). All are small, maintained and free of
  further dependencies.
- **Data:** all 16 examples and the conformance fixtures move to `0.3.0`; new signed examples and public test
  vectors (signed with a published test-only key) for third-party implementations in other languages.
- **Docs:** SPEC.md (new sections for signing, certificates and status), README API contract, `ThreatModel.md`
  (forgery, cloned registries, lookalike verifiers, key theft, status privacy), CHANGELOG.md.
- **Downstream:** the certificate verifier (`ArtTracker/certificate-verifier/`) and the registry app build on this.
  Nothing is published yet, so the breaking changes affect no external users.
