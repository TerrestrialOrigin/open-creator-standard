## ADDED Requirements

### Requirement: Certificate record
A `certificate` SHALL have the common envelope with `originRegistryId` required, plus `certificateNumber`, `workRef`,
`objectRef`, `issuer` (`did`, `name`, `creatorRef`), `issuedAt`, `attestation` (`madeByIssuer` or
`authorizedEditionCopy`), `work` (a snapshot with required `title` and `creators`) and `proof`. It MAY have
`statement`, `images`, `binding`, `replaces`, `verificationUrl` and `extensions`. The `work` snapshot MAY have
`workType`, `creation` (EDTF `date` and `display`), `medium`, `dimensions`, `edition`, `series` and
`catalogueNumber`, with the same formats and rules as in v0.2 records.

#### Scenario: Minimal certificate
- **WHEN** a signed certificate has only the required fields
- **THEN** parsing succeeds and the value is typed as a certificate

#### Scenario: Edition copy
- **WHEN** a certificate with attestation `authorizedEditionCopy` has `work.edition` of type `limited`, size 25 and
  copy number 7
- **THEN** parsing succeeds

### Requirement: No personal data beyond the issuer
A certificate SHALL NOT contain owner, buyer, price, insurance value, location or private notes; strict validation
SHALL reject such fields as unknown, and the certificate SHALL have no `privateNotes` and no `revision`.

#### Scenario: Owner on a certificate
- **WHEN** a certificate contains `owner`
- **THEN** parsing fails with an issue of code `unknownField` at path `owner`

#### Scenario: Price on a certificate
- **WHEN** a certificate contains `price`
- **THEN** parsing fails with an issue of code `unknownField` at path `price`

#### Scenario: Private notes on a certificate
- **WHEN** a certificate contains `privateNotes`
- **THEN** parsing fails with an issue of code `unknownField` at path `privateNotes`

### Requirement: The issuer is a credited creator
A certificate's `issuer.creatorRef.id` SHALL equal the `creatorRef.id` of at least one creator in its `work.creators`
snapshot.

#### Scenario: Issuer not credited
- **WHEN** a certificate's issuer refers to a creator who is not in `work.creators`
- **THEN** parsing fails with an issue of code `inconsistent` at path `issuer.creatorRef`

### Requirement: Photos are bound by hash
Every entry of a certificate's `images` SHALL have `uri`, `sha256` and `role`, and MAY have `altText`; at most 10
images are allowed, with no repeated `uri`.

#### Scenario: Image without a hash
- **WHEN** a certificate image has no `sha256`
- **THEN** parsing fails with an issue of code `required` at path `images[0].sha256`

### Requirement: Certificates are immutable snapshots
A certificate's `updatedAt` SHALL equal its `createdAt`, and its `issuedAt` SHALL equal `proof.created`. A correction
SHALL be a new certificate whose `replaces` names the old one (`certificateId` and `certificateNumber`); a certificate
SHALL NOT replace itself. `updateRecord` SHALL refuse certificates.

#### Scenario: Issue date differs from the proof
- **WHEN** a certificate's `issuedAt` differs from `proof.created`
- **THEN** parsing fails with an issue of code `inconsistent` at path `issuedAt`

#### Scenario: Certificate replacing itself
- **WHEN** a certificate's `replaces.certificateId` equals its own `id`
- **THEN** parsing fails with an issue of code `inconsistent` at path `replaces.certificateId`

#### Scenario: Update refused
- **WHEN** `updateRecord` is called with a certificate
- **THEN** it returns `ok: false` with an issue of code `invalidValue` at path `recordType`

### Requirement: Physical binding
A certificate's `binding` SHALL hold at most 5 entries, each with `method` (`label`, `nfcTag`, `qrLabel`, `hologramLabel`,
`dnaTag` or `other`), and optionally `tagId`, `placement` and `appliedOn` (EDTF day).

#### Scenario: NFC tag binding
- **WHEN** a certificate has a binding with method `nfcTag`, a `tagId` and placement "verso, lower left of the
  stretcher"
- **THEN** parsing succeeds

### Requirement: Issuing a certificate
`issueCertificate(draft, deps)` SHALL normalize every string to NFC, fill `specVersion`, `id`, `createdAt`,
`updatedAt` and `issuedAt` from the injected ID generator and clock, generate a certificate number when the draft has
none (avoiding the numbers in `deps.existingNumbers`), validate, sign with `deps.signer`, verify its own signature,
and return a validation result. When `deps.keyResolver` is given, it SHALL refuse to sign with a key that is not
authorized for the issuer.

#### Scenario: Issued certificate verifies
- **WHEN** a valid draft is issued with a test signer
- **THEN** the result is `ok: true` and the certificate's signature verifies

#### Scenario: NFD input is normalized
- **WHEN** a draft's title is in NFD
- **THEN** the issued certificate's title is the NFC form and the certificate is valid

#### Scenario: Number collision avoided
- **WHEN** the random source first produces a number already in `deps.existingNumbers`
- **THEN** the issued certificate has a different number

#### Scenario: Unauthorized key
- **WHEN** a key resolver reports the signer's key as not listed for the issuer
- **THEN** `issueCertificate` returns `ok: false` and signs nothing

### Requirement: Conflicting certificates
`findConflictingCertificates(certificates, statusList)` SHALL return the physical objects that have more than one
certificate whose status is neither `revoked` nor `replaced`.

#### Scenario: Re-issue without replacement
- **WHEN** two certificates name the same `objectRef` and the status list has no entry for either
- **THEN** that object is returned with both certificate IDs

#### Scenario: Proper replacement
- **WHEN** the older of the two certificates has status `replaced`
- **THEN** nothing is returned

### Requirement: Verifying a certificate
`verifyCertificate(input, options)` SHALL check, in order and stopping at the first failure: structure and the
signable profile (state `invalid`), the signature (state `altered`), key resolution and authority (state
`unknownSigner` or `keyRevoked`), and status (state `revoked`, `replaced`, `suspended`, `statusUnavailable` or
`current`). `statusUnavailable` SHALL carry a reason: `missing`, `invalid` (structure or signature), `wrongIssuer`,
`wrongRegistry` or `expired`; a status list counts only if it verifies, is signed by the certificate's issuer with a
key that is not revoked, and has the certificate's `originRegistryId`. It SHALL return the state, the parsed certificate when structure passed, issues, warnings and, when status
was read, the status list's `issuedAt` as `statusAsOf`.

#### Scenario: Current certificate
- **WHEN** a correctly signed certificate with a current key is verified with a fresh, valid status list from its
  issuer that has no entry for it
- **THEN** the state is `current` and `statusAsOf` is the list's `issuedAt`

#### Scenario: Altered certificate
- **WHEN** a certificate changed after signing is verified
- **THEN** the state is `altered`

#### Scenario: Revoked certificate
- **WHEN** the status list has an entry with status `revoked` and reason `notAuthentic` for the certificate
- **THEN** the state is `revoked` and the result includes the reason and `effectiveAt`

#### Scenario: Replaced certificate
- **WHEN** the status list marks the certificate `replaced` by another certificate
- **THEN** the state is `replaced` and the result names the replacement's ID and number

#### Scenario: Suspended certificate
- **WHEN** the status list marks the certificate `suspended` with reason `underReview`
- **THEN** the state is `suspended`

#### Scenario: No status list
- **WHEN** a correctly signed certificate is verified without a status list
- **THEN** the state is `statusUnavailable` with reason `missing`

#### Scenario: Expired status list
- **WHEN** the status list's `validUntil` is before the verifier's clock
- **THEN** the state is `statusUnavailable` with reason `expired`

#### Scenario: Status list from another issuer
- **WHEN** the status list is validly signed by a different DID than the certificate's issuer
- **THEN** the state is `statusUnavailable` with reason `wrongIssuer`

#### Scenario: Invalid structure
- **WHEN** the input lacks `certificateNumber`
- **THEN** the state is `invalid` and the issues include `required` at path `certificateNumber`

### Requirement: Results never overclaim
The verification states SHALL be exactly `current`, `revoked`, `replaced`, `suspended`, `statusUnavailable`,
`altered`, `unknownSigner`, `keyRevoked` and `invalid`, exported as `CERTIFICATE_RESULT_STATES`. No state SHALL claim
that an object is authentic or genuine, and SPEC.md SHALL state that `current` means "issued by this identity and not
revoked", not that an object is the one described.

#### Scenario: Closed set of states
- **WHEN** `CERTIFICATE_RESULT_STATES` is read
- **THEN** it equals the nine states listed, in that order
