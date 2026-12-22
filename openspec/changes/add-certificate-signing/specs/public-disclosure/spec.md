## ADDED Requirements

### Requirement: Signed records are published whole
`toPublicRecord` SHALL return a valid public `certificate` or `certificateStatusList` unchanged, `proof` included,
and SHALL return `notPublic` for a private one; it SHALL never return part of a signed record, because a partial copy
would no longer verify. Every field of the signed record types SHALL be classified public.

#### Scenario: Public certificate
- **WHEN** a valid certificate with `visibility` `public` is projected with no options
- **THEN** the result is deep-equal to the input and its signature still verifies

#### Scenario: Private certificate
- **WHEN** a valid certificate with no `visibility` is projected
- **THEN** the result is `notPublic`
