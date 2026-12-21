# Open Creator Standard — agent guide

This repo holds the **Open Creator Standard** (OCS): an open, versioned JSON data standard for describing creative
works, starting with original visual art. The artist's Creative Works Registry and the gallery-inventory app both use
it; they live in their own repos. The normative text is `packages/open-creator-standard/SPEC.md`, and the field
research behind it is `docs/research/artwork-field-research.md`.

## Ground rules

- **The standard is framework-free.** `packages/open-creator-standard` must not depend on Terrestrial Core, React, a
  database or any network service. Other developers must be able to implement and verify OCS records without our apps.
- **Consumers use the published package.** Apps depend on a published version of
  `@terrestrialorigin/open-creator-standard`, never on a relative path or a lasting `npm link` into this repo. A
  temporary link while debugging is fine.
- **Planning goes through OpenSpec** (`openspec/`, `/opsx:*` commands). No code without a change's artifacts.
- **Shared machine.** Other agents and projects run on this machine. Never kill processes by broad name match; this repo
  runs no services and uses no ports.

## Packages

| Package | Purpose |
|---|---|
| `packages/open-creator-standard` | OCS v0.2 record types, reference validator, public projection, JSON Schema export |

## Scripts (repo root)

| Command | What it does |
|---|---|
| `npm run typecheck` | Builds, then type-checks source, tests and scripts in every package (integration tests import the built package) |
| `npm run lint` | ESLint with type-aware rules (needs a build first on a clean checkout) |
| `npm run build` | Compiles every package |
| `npm run validate` | build + typecheck + lint + schema drift check + unit and integration tests |

There is no `npm run dev`. The repo is a library with no services to start.

## Modern Web Guidance

This project uses [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance) (MWG). Baseline target:
**`widely`** (set in `.mwgrc`, where telemetry is off).

For any task that writes or changes HTML, CSS or browser-side JS/TS (or touches accessibility, Core Web Vitals, forms or
front-end security), before writing code:

1. **Search:** `npx -y modern-web-guidance@latest search "<2–5 word generic query>"`, once per capability.
2. **Retrieve:** `npx -y modern-web-guidance@latest retrieve "<id>[,<id>]"` for the matching guides plus the broader
   discipline guide (`html`, `css`, `js`, `forms`, `accessibility`, `performance` or `security`). Read saved temp files
   in full.
3. **Implement** following the guides, including fallbacks for features above the Baseline target.
4. **Verify** the code against the guides and name them in the summary. A change's `design.md` lists the guide ids
   consulted under Decisions.

**Major rework → ask the user first.** If following a guide would mean rewriting working code outside the task's
scope, replacing a library or UI pattern in use, changing a public API, an unrequested visible redesign, or roughly
doubling the change, stop and ask before doing it. Finish the in-scope work meanwhile.
