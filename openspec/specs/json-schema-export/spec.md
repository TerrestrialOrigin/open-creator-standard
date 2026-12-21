# json-schema-export Specification

## Purpose
TBD - created by archiving change add-open-creator-standard. Update Purpose after archive.
## Requirements
### Requirement: Generated JSON Schema files
The package SHALL ship draft 2020-12 JSON Schema files in `schema/0.2/`: one self-contained file per record type and
one `record.schema.json` accepting any record type. Each file SHALL have `$schema`, an `$id` of the form
`urn:open-creator-standard:0.2:<name>`, a `title` and a `description`. The files SHALL be generated from the
TypeScript source, not written by hand.

#### Scenario: Files compile in an independent validator
- **WHEN** each file is compiled by Ajv in strict mode
- **THEN** compilation succeeds

#### Scenario: Examples validate
- **WHEN** every example record in `examples/0.2/` is validated against `record.schema.json` and against its record
  type's file
- **THEN** all are valid

### Requirement: Structural parity with the reference validator
For every structural rule, the JSON Schema and the TypeScript validator SHALL agree. Rules JSON Schema cannot express
SHALL be listed in SPEC.md as code-only, and each SHALL have a fixture that the reference validator rejects and the
JSON Schema accepts.

#### Scenario: Structural fixture rejected by both
- **WHEN** an invalid fixture breaks a structural rule (missing required field, unknown field, bad pattern, bad enum)
- **THEN** both Ajv and `parseRecord` reject it

#### Scenario: Code-only fixture documented
- **WHEN** a fixture breaks only a code-only rule (for example `2026-02-29`)
- **THEN** Ajv accepts it, `parseRecord` rejects it, and the rule appears in SPEC.md's code-only list

### Requirement: Drift check
A check SHALL regenerate the schemas in memory and fail when any committed file differs or is missing, naming the files.
It SHALL run in the test suite and as `npm run check:schema`.

#### Scenario: Schema changed without regenerating
- **WHEN** a field is added to a record schema and `schema/0.2/` is not regenerated
- **THEN** the drift check fails and names the changed file

