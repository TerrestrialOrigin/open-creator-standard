## MODIFIED Requirements

### Requirement: Record types
The standard SHALL define exactly eight record types for version 0.3, identified by `recordType`: `creator`,
`registry`, `creativeWork`, `physicalObject`, `listing`, `transfer`, `certificate` and `certificateStatusList`. The
names `digitalObject`, `holding` and `relationship` SHALL be reserved for later versions.

#### Scenario: Known record type accepted
- **WHEN** a record with `recordType` `creativeWork` and all required fields is parsed
- **THEN** parsing succeeds and the value is typed as a creative work

#### Scenario: Certificate is a record type
- **WHEN** a signed record with `recordType` `certificate` and all required fields is parsed
- **THEN** parsing succeeds and the value is typed as a certificate

#### Scenario: Reserved or unknown record type rejected
- **WHEN** a record with `recordType` `digitalObject` or `painting` is parsed
- **THEN** parsing fails with one issue of code `unknownRecordType` at path `recordType`

### Requirement: Creator record
A creator SHALL have `name` and MAY have `sortName`, `alternateNames`, `kind` (`person`, `organization`,
`collective`), `birthDate` and `deathDate` (EDTF), `nationality`, `basedIn`, `biography`, `websiteUrl` (https),
`links` (label and https URL), `identifiers` and `did` (a DID that identifies the creator as an issuer of signed
records, at most 500 characters, of the form `did:<method>:<method-specific-id>`). `deathDate` SHALL NOT be earlier
than `birthDate`. The standard SHALL NOT define contact details, postal addresses, tax identifiers or payment details.

#### Scenario: Creator with personal fields
- **WHEN** a creator has `birthDate` `1975`, `nationality` "American" and `websiteUrl` `https://janesmith.art`
- **THEN** parsing succeeds

#### Scenario: Creator with a DID
- **WHEN** a creator has `did` `did:webvh:QmSCID123:janesmith.art:ocs`
- **THEN** parsing succeeds

#### Scenario: Malformed DID
- **WHEN** a creator has `did` `janesmith.art`
- **THEN** parsing fails with an issue of code `invalidFormat` at path `did`

#### Scenario: Contact details are not part of the standard
- **WHEN** a creator contains `email`
- **THEN** parsing fails with an issue of code `unknownField` at path `email`

#### Scenario: Death before birth
- **WHEN** a creator has `birthDate` `1975` and `deathDate` `1960`
- **THEN** parsing fails with an issue of code `inconsistent` at path `deathDate`
