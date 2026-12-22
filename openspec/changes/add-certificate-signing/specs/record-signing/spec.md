## ADDED Requirements

### Requirement: Data Integrity proof on signed records
A `certificate` and a `certificateStatusList` SHALL each carry exactly one `proof` object with `type`
`DataIntegrityProof`, `cryptosuite` `eddsa-jcs-2022`, `proofPurpose` `assertionMethod`, `created` (RFC 3339 timestamp),
`verificationMethod` (a DID URL with a fragment) and `proofValue` (`z` followed by the base58btc encoding of a
64-byte signature). The record SHALL have no `@context`. A proof set (an array of proofs) SHALL be rejected in
version 0.3.

#### Scenario: Missing proof
- **WHEN** a certificate without `proof` is parsed
- **THEN** parsing fails with an issue of code `required` at path `proof`

#### Scenario: Proof set rejected
- **WHEN** a certificate's `proof` is an array of two proof objects
- **THEN** parsing fails with an issue of code `invalidType` at path `proof`

#### Scenario: Other cryptosuite rejected
- **WHEN** a certificate's `proof.cryptosuite` is `ecdsa-jcs-2019`
- **THEN** parsing fails with an issue of code `invalidValue` at path `proof.cryptosuite`

#### Scenario: Malformed proof value
- **WHEN** `proof.proofValue` decodes to 65 bytes
- **THEN** parsing fails with an issue of code `invalidFormat` at path `proof.proofValue`

### Requirement: The eddsa-jcs-2022 algorithm
Proof creation and verification SHALL follow vc-di-eddsa §3.3: the signed message SHALL be the SHA-256 of the RFC 8785
canonical form of the proof configuration (the proof without `proofValue`), followed by the SHA-256 of the canonical
form of the record without `proof`; the signature SHALL be pure Ed25519 (RFC 8032) and verification SHALL be strict
(no ZIP-215 relaxations). Because the proof configuration is hashed, changing `created`, `verificationMethod` or
`proofPurpose` SHALL invalidate the signature.

#### Scenario: W3C test vector
- **WHEN** the signed credential of vc-di-eddsa Appendix B.3 (Example 39) is verified with its published key
- **THEN** verification succeeds

#### Scenario: A changed field breaks the signature
- **WHEN** one character of a signed certificate's `work.title` is changed after signing
- **THEN** signature verification fails

#### Scenario: A changed signing time breaks the signature
- **WHEN** a signed certificate's `proof.created` is changed after signing
- **THEN** signature verification fails

#### Scenario: Member order does not matter
- **WHEN** a signed certificate's members are reordered without changing any value
- **THEN** signature verification succeeds

### Requirement: The signable profile
Every signed record SHALL meet the signable profile, checked during structural validation: object keys are ASCII;
strings are well-formed and in Unicode NFC; numbers are safe integers or decimals with at most 6 fraction digits and
an absolute value below 10^15; no object is empty. Signature verification SHALL run over the raw parsed input with
`proof` removed, never over a transformed copy, and only after structural validation passed.

#### Scenario: Text not in NFC
- **WHEN** a signed certificate's `work.title` contains "e" followed by a combining acute accent (NFD)
- **THEN** parsing fails with an issue of code `invalidFormat` at path `work.title`

#### Scenario: Number that would print in exponent form
- **WHEN** a signed certificate's dimension `height` is `0.0000001`
- **THEN** parsing fails with an issue of code `invalidValue` at that path

#### Scenario: Empty object
- **WHEN** a signed certificate contains an extension value `{}`
- **THEN** parsing fails with an issue of code `invalidValue` at that path

#### Scenario: Non-ASCII key
- **WHEN** a signed certificate contains an extension value with the key `größe`
- **THEN** parsing fails with an issue of code `invalidFormat` at that key's path

### Requirement: Multikey public keys
Public keys SHALL be Ed25519 keys encoded as Multikey: `z` followed by base58btc of the bytes `0xed 0x01` and the
32-byte key. Decoding SHALL reject any other prefix, any other length and any key of small order.

#### Scenario: Round trip
- **WHEN** a 32-byte public key is encoded with `encodeMultikey` and decoded with `decodeMultikey`
- **THEN** the same bytes are returned and the encoding starts with `z6Mk`

#### Scenario: Wrong prefix
- **WHEN** a multibase string whose decoded bytes start with `0xec 0x01` is decoded
- **THEN** decoding fails

#### Scenario: Small-order key
- **WHEN** the Multikey of a small-order point (the identity point: `0x01` followed by 31 zero bytes) is decoded
- **THEN** decoding fails

### Requirement: Issuer identity and key authority
A signed record SHALL name its issuer by a DID in `issuer.did`, and `proof.verificationMethod` SHALL be a DID URL under
that DID. Keys SHALL be resolved through an injected `KeyResolver`. A resolved key SHALL count only when its controller
equals the issuer DID, it is listed for `assertionMethod`, and it decodes as a valid Multikey. A `did:key` issuer SHALL
be accepted only when the verifier is explicitly in test mode.

#### Scenario: Verification method under another DID
- **WHEN** a certificate's issuer is `did:web:artist.example:ocs` and its verification method is
  `did:web:other.example#key-1`
- **THEN** verification returns state `unknownSigner`

#### Scenario: Key not listed for assertions
- **WHEN** the resolver returns the key with purposes `authentication` only
- **THEN** verification returns state `unknownSigner`

#### Scenario: Key cannot be resolved
- **WHEN** the resolver returns `found: false`
- **THEN** verification returns state `unknownSigner`

#### Scenario: did:key outside test mode
- **WHEN** a certificate signed with a `did:key` issuer is verified without test mode
- **THEN** verification returns state `unknownSigner`

### Requirement: Key state and signing time
The resolved key's state SHALL decide how a valid signature counts: a `current` key counts; a `retired` key counts
with the warning `keyRetired`; a `revoked` key SHALL give the state `keyRevoked`. A `proof.created` more than five
minutes after the verifier's clock SHALL add the warning `createdInFuture`. `proof.created` SHALL NOT be treated as
evidence of when a record was signed.

#### Scenario: Retired key
- **WHEN** a correctly signed certificate's key resolves with state `retired`
- **THEN** the verification result carries the warning `keyRetired` and the state is decided by status as usual

#### Scenario: Revoked key
- **WHEN** a correctly signed certificate's key resolves with state `revoked`
- **THEN** verification returns state `keyRevoked`

#### Scenario: Signing time in the future
- **WHEN** a certificate's `proof.created` is one hour after the verifier's clock
- **THEN** the verification result carries the warning `createdInFuture`

### Requirement: Signing seams
Signing SHALL go through an injected `Signer` (a verification method and an async `sign` function) and verification
through an injected `SignatureVerifier`, with a default verifier built on `@noble/ed25519` in strict mode. The package
SHALL NOT store, log or serialize private keys; `createEd25519Signer` SHALL keep its key private to the returned
signer.

#### Scenario: Deterministic signature
- **WHEN** the same certificate draft is issued twice with the same test signer, clock, ID generator and random source
- **THEN** both results are byte-identical, signature included

#### Scenario: Signer key is not exposed
- **WHEN** a signer made by `createEd25519Signer` is serialized with `JSON.stringify`
- **THEN** the output contains no key material

### Requirement: Record digest for timestamps
`recordDigest(record)` SHALL return the lowercase hexadecimal SHA-256 of the RFC 8785 canonical form of the whole
signed record, `proof` included.

#### Scenario: Digest ignores member order
- **WHEN** the digests of a signed certificate and of the same certificate with reordered members are computed
- **THEN** they are equal

#### Scenario: Digest covers the proof
- **WHEN** the digests of two certificates that differ only in `proof.proofValue` are computed
- **THEN** they differ

### Requirement: Public test vectors
The package SHALL ship test vectors in `test-vectors/0.3/`: the W3C B.3 vector, a signed certificate and a signed
status list made with a published test-only `did:key`, their canonical forms and hashes, and negative vectors (altered
field, wrong key, non-NFC text, exponent-form number, empty object, duplicate key, proof set, small-order key,
non-canonical signature). Each vector SHALL state its expected result, and a drift test SHALL regenerate the
deterministic vectors and compare them.

#### Scenario: Every vector gives its stated result
- **WHEN** each file in `test-vectors/0.3/` is verified through the public API in test mode
- **THEN** each produces the result its manifest states

#### Scenario: Vectors are up to date
- **WHEN** the deterministic vectors are regenerated
- **THEN** they are byte-identical to the committed files
