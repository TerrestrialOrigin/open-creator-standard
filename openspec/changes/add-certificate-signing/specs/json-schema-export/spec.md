## MODIFIED Requirements

### Requirement: Generated JSON Schema files
The package SHALL ship draft 2020-12 JSON Schema files in `schema/0.3/`: one self-contained file per record type, the
signed types `certificate` and `certificateStatusList` included, and one `record.schema.json` accepting any record type.
Each file SHALL have `$schema`, an `$id` of the form `urn:open-creator-standard:0.3:<name>`, a `title` and a
`description`. The files SHALL be generated from the TypeScript source, not written by hand. Signature validity and the
signable profile are code-only rules and SHALL be listed in SPEC.md's code-only table with a fixture each.

#### Scenario: Files compile in an independent validator
- **WHEN** each file is compiled by Ajv in strict mode
- **THEN** compilation succeeds

#### Scenario: Examples validate
- **WHEN** every example record in `examples/0.3/` is validated against `record.schema.json` and against its record
  type's file
- **THEN** all are valid

#### Scenario: Signature is not a structural rule
- **WHEN** a certificate whose signature was broken by changing its title is validated with Ajv
- **THEN** Ajv accepts it, and `verifyCertificate` returns state `altered`
