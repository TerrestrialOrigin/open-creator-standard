## ADDED Requirements

### Requirement: Status list record
A `certificateStatusList` SHALL have the common envelope with `originRegistryId` required and `visibility` `public`,
plus `issuer` (`did`, `name`, `creatorRef`), `sequence` (positive integer), `issuedAt`, `entries` and `proof`, and MAY
have `validUntil`. `issuedAt` SHALL equal `proof.created`, and `validUntil`, when present, SHALL be after `issuedAt`.

#### Scenario: Empty list
- **WHEN** a signed status list has `entries` `[]`
- **THEN** parsing succeeds

#### Scenario: Private status list
- **WHEN** a status list has `visibility` `private`
- **THEN** parsing fails with an issue of code `invalidValue` at path `visibility`

#### Scenario: Validity ends before issue
- **WHEN** `validUntil` is earlier than `issuedAt`
- **THEN** parsing fails with an issue of code `inconsistent` at path `validUntil`

### Requirement: Status entries
Each entry SHALL have `certificateId`, `certificateNumber`, `status` (`revoked`, `replaced` or `suspended`), `reason`
(`issuedInError`, `correction`, `lostCertificate`, `disownedByCreator`, `notAuthentic`, `destroyed`, `underReview` or
`other`) and `effectiveAt`, and MAY have a single-line public `note` of at most 200 characters. An entry SHALL have
`replacedBy` (`certificateId` and `certificateNumber`) exactly when its status is `replaced`. A list SHALL hold at most
10,000 entries with no repeated `certificateId`. Entries SHALL NOT hold personal data; the standard defines no field for
it.

#### Scenario: Replaced without a replacement
- **WHEN** an entry has status `replaced` and no `replacedBy`
- **THEN** parsing fails with an issue of code `required` at path `entries[0].replacedBy`

#### Scenario: Replacement on a revoked entry
- **WHEN** an entry has status `revoked` and a `replacedBy`
- **THEN** parsing fails with an issue of code `inconsistent` at path `entries[0].replacedBy`

#### Scenario: Repeated certificate
- **WHEN** two entries name the same `certificateId`
- **THEN** parsing fails with an issue of code `duplicate` at path `entries[1].certificateId`

#### Scenario: Unknown reason
- **WHEN** an entry's `reason` is `buyerComplained`
- **THEN** parsing fails with an issue of code `invalidValue` at path `entries[0].reason`

### Requirement: Final statuses cannot be undone
`checkStatusListSuccession(previous, next)` SHALL return no issues when `next` may follow `previous`, and otherwise
issues for: a `sequence` that does not increase; a different `originRegistryId` or `issuer.did`; a `revoked` or
`replaced` entry that is missing from `next` or whose `status`, `reason`, `effectiveAt` or `replacedBy` changed. A
`suspended` entry MAY be removed or changed.

#### Scenario: Revoked entry removed
- **WHEN** `previous` revokes a certificate and `next` has no entry for it
- **THEN** one issue of code `inconsistent` names that certificate

#### Scenario: Sequence not increased
- **WHEN** `next.sequence` equals `previous.sequence`
- **THEN** one issue of code `inconsistent` is reported at path `sequence`

#### Scenario: Suspension lifted
- **WHEN** `previous` suspends a certificate and `next` has no entry for it, with a higher sequence
- **THEN** no issue is reported

### Requirement: Issuing the next status list
`issueStatusList(previous, changes, deps)` SHALL build the next list from `previous` (or a first list with
`sequence` 1 when `previous` is null), apply the changes (new or updated entries, lifted suspensions), set `issuedAt`
and the envelope from the injected clock and ID generator, check `checkStatusListSuccession`, sign with `deps.signer`,
verify its own signature, and return a validation result.

#### Scenario: First list
- **WHEN** `issueStatusList(null, { revoke: [one certificate] }, deps)` is called
- **THEN** the result is a signed list with `sequence` 1 and one `revoked` entry

#### Scenario: Attempt to un-revoke
- **WHEN** the changes would remove a `revoked` entry of `previous`
- **THEN** the result is `ok: false` and nothing is signed
