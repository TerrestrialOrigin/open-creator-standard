# Open Creator Standard

An open, versioned JSON data standard for describing creative works, starting with original visual art: who made a
work, what it is, its physical copies, offers to sell them, and changes of hands. An artist's registry and a gallery's
inventory can describe the same artwork the same way, and anyone can implement the standard without our code.

| Where | What |
|---|---|
| `packages/open-creator-standard/SPEC.md` | The standard itself (normative) |
| `packages/open-creator-standard/schema/0.2/` | JSON Schema files (draft 2020-12), generated from the reference implementation |
| `packages/open-creator-standard/examples/0.2/` | Example records |
| `packages/open-creator-standard/test/integration/fixtures/` | Conformance fixtures: records that must be accepted or rejected |
| `packages/open-creator-standard/README.md` | The TypeScript reference implementation and its API |
| `docs/research/artwork-field-research.md` | The research behind the field set |
| `ThreatModel.md` | Threats, mitigations and personal-data handling |

## Development

Use Node 24 (see `.nvmrc`). Run `npm ci`, then `npm run validate`, which runs the build, type-check, lint, JSON Schema
drift check, unit tests and integration tests. `AGENTS.md` lists the other scripts and the project's ground rules.

## License

[MIT](LICENSE). The specification, the schemas, the examples and the reference package are all covered by it, so
anyone may implement the standard, in any language, and ship the package in their own software.
