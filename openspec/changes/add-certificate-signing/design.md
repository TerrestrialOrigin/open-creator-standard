## Context

OCS v0.2 describes creators, registries, works, physical objects, listings and transfers, validates them with Zod and
publishes them through an allowlist projection. It has no notion of a certificate and no signatures; `certificate` is
a reserved record type name.

Two research reports inform this change:

- `docs/research/certificate-practice-research.md`: 16 certificate products, industry guidance, forgery cases,
  lifecycle and verification UX.
- `docs/research/certificate-signing-research.md`: W3C Data Integrity and `eddsa-jcs-2022`, RFC 8785, DIDs, status
  lists, OpenTimestamps, Ed25519 implementations, WordPress constraints.

Their combined conclusions:

- The paper is the weak point. Copied genuine certificates travel with fakes, and lookalike verification sites exist.
- Credibility comes from an identifiable issuer who can still be reached, and specific, checkable claims about one
  object.
- No product publishes an open certificate format, and several vendors have disappeared along with their
  certificates.
- A signature proves who said what. It does not prove the object in front of you is the one described.

Downstream consumers:

- **The certificate verifier** (`ArtTracker/certificate-verifier/`, its own repo and change): one npm core wrapped as
  a standalone web app, a WordPress plugin that also hosts the artist's registry and keys on their own domain, and
  part of our hosted service.
- **The registry app,** which issues certificates.

Both depend on the published package and must share its rules, not reimplement them. All of our code is TypeScript.
The WordPress plugin's PHP is a thin wrapper that only does plumbing: routes, headers, uploads, settings and embedding
the web component. Verification runs the same npm package in the visitor's browser, and signing never happens on the
WordPress server.

## Goals / Non-Goals

**Goals:**

- A certificate record that can be verified by anyone, offline for the signature and with one fetch for status,
  without our service existing.
- One signature format that third-party implementations in any language can reproduce byte for byte,
  backed by public test vectors.
- A closed set of verification results that never overclaim.
- Revocation and replacement that cannot be undone silently, and that do not reveal who checks which certificate.
- Certificates that carry no personal data beyond the issuing artist's public identity.

**Non-Goals:**

- **Others issuing:** a gallery issuing on behalf of an artist, publishers, estates, experts and delegations, and
  proof sets (co-signing). v0.3 certificates are issued by a creator of the work. The `issuer` object leaves room for a
  `role` later.
- **Network work:** resolving `did:web` / `did:webvh` over the network, verifying the DID log, the message catalogue
  and UI wording, rate limiting, and NFC tag cryptography (NTAG 424 SUN). These belong to the verifier.
- **Trusted timestamps:** stamping and verifying OpenTimestamps proofs. This change defines only the digest to stamp
  (later change).
- **Signing other record types** (works, objects). Their public projection differs from their stored form, so they
  need their own design.
- Wrapping certificates as W3C Verifiable Credentials, Bitstring Status List and a JSON-LD context. The format leaves
  this open (D1).
- Key custody, backup and recovery UX (apps), and C2PA.

## Decisions

### D1. An OCS record with an embedded Data Integrity proof

Certificates and status lists carry a single `proof` object: `type: "DataIntegrityProof"`,
`cryptosuite: "eddsa-jcs-2022"`, `proofPurpose: "assertionMethod"`, `created`, `verificationMethod`, `proofValue`.
There is no `@context`. Data Integrity §2.4.2 allows that, and in return forbids extending the proof terms, which we
don't.

- **Rejected: making the certificate a VC 2.0 credential.** That needs an OCS JSON-LD context and heavier verifiers.
- **Rejected: a custom detached signature.** No vectors, no interoperability, and it would leave the key reference
  and the signing time unsigned. `eddsa-jcs-2022` hashes the proof configuration too, so those are signed.
- **Kept open:** the record can later become a VC's `credentialSubject`.

v0.3 allows exactly one proof. An array (proof set) is rejected until co-signing is designed.

### D2. The cryptosuite is implemented in the package, behind seams

The algorithm (vc-di-eddsa §3.3):

- `hashData = SHA-256(JCS(proofConfig)) ‖ SHA-256(JCS(document without proof))`;
- `signature = Ed25519(hashData)`;
- `proofValue = "z" + base58btc(signature)`.

It is about 150 lines on four small, audited or reference libraries:

- `canonicalize` (RFC 8785, by the RFC's author);
- `@noble/hashes` (SHA-256);
- `@noble/ed25519` (Ed25519), with `zip215: false` for strict RFC 8032 verification;
- `@scure/base` (base58btc).

**Rejected: Digital Bazaar's suite.** It needs `jsonld-signatures` and a document loader.

**Seams:**

- `SignatureVerifier { verify(publicKey, message, signature): Promise<boolean> }` and
  `Signer { verificationMethod; sign(message): Promise<Uint8Array> }`.
- The default verifier uses noble everywhere. WebCrypto Ed25519 is only "newly available" Baseline (since
  2025-05-29), and engines differ on edge cases, so one implementation gives the same answer in every browser, Node
  and our tests.
- A WebCrypto implementation can be plugged in behind the same interface.
- `createEd25519Signer(privateKey, verificationMethod)` exists for tests, CLIs and apps that hold raw keys. Apps
  should prefer non-extractable WebCrypto keys behind their own `Signer`.

**Testing:** the suite is checked against the W3C vector (vc-di-eddsa Appendix B.3). The research verified that
vector independently. Data Integrity Example 2 is not a valid signature and must not be used.

### D3. The signable profile

Signed records must survive round trips through JavaScript, PHP and any JSON library unchanged. Every signed record
type must therefore meet these rules, checked in code as part of structural validation:

1. Object keys are ASCII.
2. Strings are well-formed (no lone surrogates) and in Unicode NFC.
3. Numbers are safe integers, or decimals with at most 6 fraction digits and magnitude below 10^15, so no exponent
   form ever appears.
4. No empty objects: PHP decodes `{}` as an empty array and re-encodes it as `[]`.
5. No duplicate keys. For JSON text this applies to **every** record type (D13); parsed values cannot hold
   duplicates.

**Where the rules are enforced:**

- **On issue:** the issuing functions normalize draft strings to NFC before signing, so a user pasting NFD text from
  macOS gets a valid certificate. They don't reject it.
- **On verify:** non-NFC text is rejected as a profile violation, because the bytes no longer match what any
  conforming signer produces.
- **What gets verified:** the raw parsed input minus `proof`, not the Zod output. Zod could transform data and verify
  something other than what was signed. Structural validation still runs first and must pass.

### D4. Issuer identity is a DID; the package defines rules, verifiers resolve

**The issuer:**

- `issuer.did` names the issuer. `proof.verificationMethod` must be a DID URL under that DID (`<did>#<fragment>`).
- `did:webvh` is recommended: path-based, portable, with a self-verifying key history. A forger who clones a
  registry gets a different SCID, and a domain hijacker cannot extend the log.
- `did:web` is allowed (simpler, no history). `did:key` is for tests and vectors only.
- The `creator` record gains an optional public `did`, which links the person to the identity.

**The interface:** the package defines
`KeyResolver { resolve(verificationMethod): Promise<KeyResolution> }`. A `KeyResolution` is either
`{ found: false, reason }` or a resolved key with:

- `controller` and `publicKeyMultibase` (Multikey, `z6Mk…`);
- `purposes`, which must include `assertionMethod`;
- `state`: `current`, `retired` (rotated out normally, with a date) or `revoked` (compromise, with a date).

**The rules:**

- A pure `checkKeyAuthority` applies the Controlled Identifiers rules: the controller equals the issuer DID, the key
  is listed for `assertionMethod`, and it is a valid Ed25519 key that is not of small order.
- The package ships `didKeyResolver`, which is pure since the key is inside the DID, for tests and vectors.
- `did:web` and `did:webvh` resolvers live in the verifier (network, `didwebvh-ts`).
- A verifier must report a `did:key` issuer as `unknownSigner` outside test mode. Otherwise anyone can mint an
  identity.

### D5. Time and key state

`proof.created` is the signer's own claim. It is not evidence.

**Key state** (Controlled Identifiers §5.5.1):

- **current:** the signature counts.
- **retired:** the signature counts, with the warning `keyRetired` ("signed with a key that has since been
  replaced"). A trusted timestamp proving the record predates retirement would remove the warning. That's the later
  timestamps change.
- **revoked:** the result is `keyRevoked`, not `current`. A thief can backdate `created`. The same later change can
  restore certificates proven older than the revocation.

**Clock:** a `created` more than 5 minutes after the verifier's clock gives the warning `createdInFuture`.

**Consistency:** `issuedAt` on a certificate must equal `proof.created`. Two dates that could disagree would only
confuse.

### D6. The certificate is a signed snapshot of one physical object

**What it contains:**

- `workRef` and `objectRef`. One certificate covers one original or one edition copy.
- A `work` snapshot, copied rather than referenced: title, creators with attribution, work type, creation date
  (EDTF plus display text), medium, dimensions, edition, series and catalogue number. Later registry edits cannot
  change what was attested, and the certificate verifies offline.
- `images` with required `sha256`, so a swapped photo fails.
- An optional `binding` (label, NFC tag, hologram, DNA tag) describing what physically links certificate and object.
- An optional `replaces`.
- `attestation`, from a closed list: `madeByIssuer` (the artist made this object) or `authorizedEditionCopy` (a copy
  in an edition the artist authorized, e.g. printed by a workshop).
- An optional `statement`. Hedged wording is not a separate value; an attributed work uses the creator's
  `attribution` qualifier.

**The issuer** must be a creator credited in the snapshot: `issuer.creatorRef` equals a snapshot creator's
`creatorRef`.

**What it can never contain:** there is no field for owner, buyer, price, insurance value or location, and strict
records reject unknown fields. Certificates also have no `privateNotes`, since they are signed public documents.

**Certificates are immutable:**

- No `revision`, and `updatedAt` equals `createdAt`.
- A correction means a new certificate with `replaces`, plus a `replaced` status entry for the old one.
- Deleting a certificate is never the way to revoke it. A deleted certificate looks "not found", which is weaker
  than "revoked".

### D7. One signed status list per registry, fetched whole

A `certificateStatusList` holds:

- the registry (`originRegistryId`), `issuer` and `issuedAt`;
- a `sequence` that increases with every version;
- an optional `validUntil`;
- `entries[]`, each with `certificateId`, `certificateNumber`, `status`, `reason`, `effectiveAt`, `replacedBy`
  (exactly when replaced) and an optional short public `note`.

Statuses:

- `revoked` and `replaced` are **final**.
- `suspended` is reversible: the entry is removed or changed to a final status later.

Reasons are coarse: `issuedInError`, `correction`, `lostCertificate`, `disownedByCreator`, `notAuthentic`,
`destroyed`, `underReview`, `other`. A pure `checkStatusListSuccession(previous, next)` enforces the order: the
sequence increases, final entries are never removed or changed, and the registry and issuer stay the same.

**Status only counts if it is trustworthy:**

- The list must verify, be signed by the certificate's issuer and belong to the certificate's registry.
- A missing, unverifiable or expired list gives `statusUnavailable`. It never falls back to `current`.
- The whole list is fetched, so the host learns only that someone checked this artist. There are no per-certificate
  status URLs.
- Entries hold no personal data.

**Rejected: Bitstring Status List.** It requires the VC model (D1). It can be mapped later.

### D8. Verification order and result codes

`verifyCertificate(input, { keyResolver, statusList, clock, signatureVerifier? })` runs these steps in order and
stops at the first failure:

1. **Structure and signable profile.** Failure gives `invalid`, with issues.
2. **Signature over the raw input.** Failure gives `altered`.
3. **Key resolution and authority.** Failure gives `unknownSigner`, a revoked key gives `keyRevoked`, and a retired
   key gives the warning `keyRetired`.
4. **Status.** The result is `revoked`, `replaced` (naming the replacement), `suspended`, `statusUnavailable` (with
   a reason: missing, invalid, wrong issuer, expired) or `current`.

The result is `{ state, certificate?, issues, warnings, statusAsOf? }`. "Not found" is a lookup result in the
verifier, not a package state. Words for each state belong in the verifier's message catalogue. SPEC.md gives
normative guidance: never say "authentic", "genuine" or "guaranteed"; colour is never the only signal; "current"
means issued and not revoked, not that an object is genuine.

### D9. Issuing through the factory

`issueCertificate(draft, deps)` takes `deps = { signer, clock, idGenerator, randomSource? }`. It:

1. normalizes strings to NFC;
2. fills the envelope (`specVersion`, `id`, `createdAt = updatedAt = issuedAt`);
3. generates a certificate number when the draft has none;
4. validates;
5. signs;
6. verifies its own signature against the signer's public key;
7. returns a `ValidationResult`.

Status lists are issued the same way. `issueStatusList(previous, changes, deps)` builds the next version
(`sequence + 1`, entries merged), checks the succession rules and signs. `updateRecord` refuses both signed types.

**Guarding against duplicates:** a pure `findConflictingCertificates(certificates, statusList)` lists physical
objects with more than one certificate that is neither revoked nor replaced. Apps call it before issuing, which
guards against double clicks and duplicate issues.

### D10. Certificate numbers

**Format:** an optional issuer prefix (2–4 letters from the SKU prefix alphabet) followed by 8 random symbols from
Crockford base32 and one Luhn-mod-32 check symbol, grouped for reading: `JS-7K3M-9QX2-T`, or `7K3M-9QX2-T` with no
prefix.

- **Random, not sequential.** 40 bits make enumeration through a verifier impractical. Rate limiting is the
  verifier's job.
- **Normalization (as for SKUs):** uppercase, strip spaces and dashes, read O as 0 and I or L as 1. U is not in the
  alphabet. The check symbol catches every single-character error and most adjacent swaps.
- **Uniqueness within a registry** is the issuer's job. The generator takes a `RandomSource` seam (default
  `crypto.getRandomValues`), and the factory retries on a collision with a supplied set of existing numbers.

### D11. Record digest for timestamps

`recordDigest(record)` is the lowercase hex SHA-256 of `JCS(record)`, proof included. It is the value to anchor with
OpenTimestamps. SPEC.md recommends storing the upgraded `.ots` proof as a sidecar file named `<record id>.ots` next to
the record. It cannot go inside the signed content. Verifying `.ots` proofs is the later timestamps change.

### D12. Disclosure of signed records

Every certificate and status-list field is classified public. `toPublicRecord` returns a public signed record whole,
proof included, and a private one as `notPublic`. It never returns a partial copy, because that would break the
signature. Status lists must have `visibility: public`. A certificate defaults to private like every record, so the
artist decides when to publish it; an uploaded file can be verified either way.

### D13. Version 0.3 and duplicate keys

**Versions:**

- `SPEC_VERSION` becomes `0.3.0` and the validator accepts only `0.3.<patch>` (SPEC §9).
- Examples move to `examples/0.3/` and schema files to `schema/0.3/`, and the drift check follows.
- A `CHANGELOG.md` lists the breaking changes. Nothing is published, so no one is affected.

**Duplicate keys:** `parseRecordJson` scans the raw text for duplicate keys in any object before `JSON.parse`. That
parser silently keeps the last value, which is a signature-confusion risk for signed records and a data-loss surprise
for all records. A duplicate gives one `duplicate` issue at the object's path. The scan is a small tokenizer, bounded
by the 1 MiB input limit and the existing depth limit.

### D14. Public test vectors

`test-vectors/0.3/`, shipped in the package, contains:

- **Positive:** the W3C B.3 vector, a signed certificate and a signed status list made with a published test-only
  `did:key`, and their canonical bytes and hashes.
- **Negative:** an altered field, a wrong key, non-NFC text, an exponent-form number, an empty object, a duplicate
  key, a proof set, a small-order key and a non-canonical `S`.

Each vector states the expected result code. Third-party implementations in other languages run the same files. Since
Ed25519 is deterministic, the vectors are stable and can be regenerated and checked by a drift test.

### D15. Seams and module layout

New modules:

- `src/signing/`: canonical JSON, base58 and Multikey, `dataIntegrity.ts` (create and verify proof), `signers.ts`,
  `verifiers.ts`, `keyResolution.ts` (interface, `didKeyResolver`, `checkKeyAuthority`), `signableProfile.ts`,
  `recordDigest.ts`;
- `src/records/certificate.ts` and `src/records/certificateStatusList.ts`;
- `src/certificateNumber/`;
- `src/certificates/` (`issueCertificate`, `issueStatusList`, `verifyCertificate`, `checkStatusListSuccession`,
  `findConflictingCertificates`).

Every external dependency (randomness, clock, IDs, signing, verification, key resolution) is an injected interface
with a default, wired by the caller. Functions stay short. Shared test builders extend
`src/testSupport/recordBuilders.ts` rather than being copied.

### D16. Test Strategy

**Unit** (the `src/**` and `scripts/**` projects):

- **Crypto and encoding:** JCS against the RFC 8785 / cyberphone vectors; base58btc and Multikey round trips and
  prefix rejection; the W3C B.3 vector; strict verification rejecting small-order keys and non-canonical `S`.
- **Rules:** the signable-profile rules one by one; certificate and status-list schemas (required fields, forbidden
  fields, conditional rules); certificate number generation (injected randomness), check symbol and normalization;
  status-list succession.
- **Decisions:** the `verifyCertificate` decision table with `didKeyResolver` and fake resolvers for retired,
  revoked and missing keys; `findConflictingCertificates`.
- **Factory:** issuing functions with fixed clock, IDs, randomness and test signer, deterministic down to the
  signature bytes.
- **Parsing:** duplicate-key scanning, including nested objects, escaped keys and keys that differ only by escape
  form (`"a"` vs `"\u0061"`).

**Integration** (`test/integration/**`, through the built package with no mocks on the tested path):

- examples and conformance fixtures, structural and code-only;
- Ajv parity for the new schema files;
- the test vectors verified through the public API, with a drift test that regenerates them;
- SPEC table consistency, including the new record types;
- the schema drift script.

Real signing, real canonicalization and real verification run with only `didKeyResolver`, which is a real resolver,
not a mock.

**E2E:** not applicable. This change is a library with no UI; the verifier change owns browser tests.

**Mutation spot-check:** disable the status check, one profile rule and one result code, and confirm the tests go
red.

### D17. Modern Web Guidance

Not applicable: this change has no HTML, CSS or browser UI. The verifier change will consult the guides for the web
component and the WordPress pages.

## User error scenarios

| Mistake | Handling |
|---|---|
| The artist edits a signed certificate (fixes a typo in the title) | The signature no longer verifies: `altered`. The SPEC and the app guide them to issue a replacement with `replaces` and a `replaced` status entry. |
| Two certificates for the same object (double click, re-issue without `replaces`) | `findConflictingCertificates` reports the object, so apps check before issuing. Checking a set of records flags it too. |
| A typo in a certificate number typed into a verifier | The check symbol fails: `invalidFormat` at the number. Spaces, dashes, lower case, O for 0 and I or L for 1 are normalized first. |
| Text pasted as NFD (macOS) | Issuing normalizes to NFC before signing. Verifying a hand-made NFD record fails the profile with a clear message. |
| A dimension entered as 1e-7 or with 9 decimals | The profile rejects it at the field: "at most 6 decimal places, no exponent". |
| The signing key isn't listed in the artist's DID document (misconfiguration) | Issuing can take an optional `keyResolver` and refuses to sign with an unauthorized key. Without one, verifiers report `unknownSigner`. |
| The artist "revokes" by deleting the certificate from the registry | The SPEC forbids it: revocation goes through the status list. Verifiers say "not found", which is weaker, and docs explain why. |
| Device clock wrong when signing | `created` in the future gives the warning `createdInFuture` (over 5 minutes of skew). In the past, nothing can be detected without timestamps. |
| The host serves an old status list (stale cache, rollback) | `validUntil` makes a stale list "status unavailable". Verifiers that cached a newer list detect a lower `sequence` with `checkStatusListSuccession`. |
| A key is lost | Existing certificates still verify. New ones need a key rotated in through the DID (pre-rotation in did:webvh). The registry app's recovery UX is out of scope. |
| A status entry marks the wrong certificate as revoked | Revocation is final by design (D7). The fix is to issue a new certificate for the object and say so in the note. `suspended` exists for "under review" when unsure. |

## Security analysis

New threats T11–T21 go into `ThreatModel.md`, with mitigations:

- **T11, fabricated works in a cloned registry:** verification is against the creator's DID. A clone has a different
  DID or SCID, and verifiers display it.
- **T12, lookalike verification sites:** the QR target is untrusted. The certificate prints the plain verifier
  address and number, and verifiers show which registry and identity answered.
- **T13, copied genuine certificates:** hashed photos, a specific snapshot, an optional physical binding and status
  help. The residual risk is inherent and stated in the SPEC.
- **T14, key theft:** DID rotation and revocation, plus the `keyRevoked` state. Keys never live on a WordPress
  server or our service (SPEC custody rule). Timestamps come later.
- **T15, signature confusion:** the signable profile, verification over raw input, strict Ed25519, small-order key
  rejection and shared vectors.
- **T16, status suppression or rollback:** `validUntil`, `sequence`, the succession check and `statusUnavailable`.
  Never fall back to `current`.
- **T17, status lookups revealing who checks what:** whole-list fetches, no per-certificate URLs, no personal data in
  entries.
- **T18, enumerating certificate numbers:** 40 random bits, plus rate limiting in verifiers.
- **T19, personal data in widely copied signed records:** owner, price and location fields don't exist on
  certificates, and the only person named is the issuing creator in their public role.
- **T20, resource exhaustion:** the 1 MiB input limit, caps on entries (10,000), `proofValue` length and decoded
  sizes, and a bounded duplicate-key scan.
- **T21, overclaiming:** result codes never say "authentic", and the SPEC carries wording rules.

## API contract (README)

New public exports, documented in the package README:

- **Issuing and verifying:** `issueCertificate`, `issueStatusList`, `verifyCertificate`, `verifyRecordProof`,
  `checkStatusListSuccession`, `findConflictingCertificates`.
- **Signing building blocks:** `createProof`, `verifyProof`, `canonicalJson`, `recordDigest`.
- **Keys:** `createEd25519Signer`, `nobleSignatureVerifier`, `didKeyResolver`, `checkKeyAuthority`,
  `encodeMultikey`, `decodeMultikey`.
- **Certificate numbers:** `generateCertificateNumber`, `normalizeCertificateNumber`, `isValidCertificateNumber`.
- **Constants:** `CERTIFICATE_RESULT_STATES`, `CERTIFICATE_STATUSES`, `CERTIFICATE_STATUS_REASONS`,
  `ATTESTATION_TYPES`, `BINDING_METHODS`.
- **Types:** `Signer`, `SignatureVerifier`, `KeyResolver`, `KeyResolution`, `CertificateVerification`, and the
  `Certificate` and `CertificateStatusList` record types.

Verification is async because signatures may use async crypto. Parsing stays synchronous.

## Risks / Trade-offs

- **did:webvh is a young DIF spec.** Ratification and its standing in the new W3C DID Methods WG are unconfirmed. →
  The package depends only on the resolver interface. If did:webvh proves too heavy, path-based did:web is the
  documented fallback, keeping retired keys with `expires`.
- **No timestamps in v0.3.** Any key rotation makes older certificates show `keyRetired`, and a key revocation turns
  all certificates from that key into `keyRevoked`. → This is honest. The timestamps change should follow soon, and
  apps can stamp `recordDigest` values from day one.
- **Noble instead of WebCrypto.** Signing in JS cannot be constant-time. → That matters only for apps that sign
  (custody guidance); verifying is unaffected.
- **Apache-2.0 `canonicalize` inside a GPL WordPress plugin.** Apache-2.0 is compatible with GPLv3, and WordPress is
  "GPLv2 or later". → To confirm in the verifier change. The package license is still open.
- **One proof only.** Galleries and estates can't co-sign yet. → Proof sets come with delegation.
- **Breaking 0.3.** → Nothing is published. Examples and fixtures are regenerated and the changelog lists everything.

## Migration Plan

Nothing is published, so there are no external records to migrate. Within the repo:

- bump `specVersion` in examples and fixtures;
- move `schema/0.2` to `schema/0.3` and regenerate;
- update the drift-check directory and the package `exports`;
- tag the v0.2 commit as `ocs-v0.2` for reference.

The 0.2 schema files remain in git history.

## Open Questions

- The license for the standard and the package. It is needed before publication, and the WordPress plugin's
  GPL-compatibility depends on it.
- Whether to register a `/.well-known/` suffix for OCS later. It isn't needed, since DIDs are path-based.
- Where the hosted service's DIDs live (`did:webvh:{SCID}:<host>:artists:<slug>`). The hosted service decides.
