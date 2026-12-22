# @terrestrialorigin/open-creator-standard

Reference implementation of the **Open Creator Standard (OCS) 0.2**: TypeScript types, a validator, a public
projection, a record factory, checkout-safe SKUs and the generated JSON Schema files. The standard itself is described
in [SPEC.md](SPEC.md); this package is one implementation of it.

- No framework, database or network dependency. Runs in Node 24+ and in browsers. (In browsers, the default id
  generator uses `crypto.randomUUID()`, which needs a secure context: an `https:` page or `localhost`.)
- One runtime dependency: [Zod](https://zod.dev) (an internal detail — it never appears in the API).
- Published on npm as a restricted package in the `@terrestrialorigin` scope, `UNLICENSED` until the license is
  decided. Install it with `npm install @terrestrialorigin/open-creator-standard` (needs access to the scope).

## What is in the box

| Path | Contents |
|---|---|
| `dist/` | Compiled ESM and type declarations (`import … from '@terrestrialorigin/open-creator-standard'`) |
| `schema/0.2/*.schema.json` | JSON Schema draft 2020-12: one file per record type and `record.schema.json` for any record |
| `examples/0.2/*.json` | Valid example records: an artist's registry, a gallery intake, listings and a sale |
| `SPEC.md` | The normative standard: fields, formats, disclosure classes, code-only rules, versioning |

## Usage

### Validate untrusted input

```ts
import { parseRecordJson, formatIssuePath } from '@terrestrialorigin/open-creator-standard';

const result = parseRecordJson(fileText); // 1 MiB limit by default: parseRecordJson(text, { maxBytes })
if (result.ok) {
  const record = result.value; // typed OcsRecord; narrow with record.recordType
} else {
  for (const issue of result.issues) {
    console.log(`${formatIssuePath(issue.path)}: ${issue.code} — ${issue.message}`);
  }
}
```

`parseRecordJson` throws a `RangeError` only when `maxBytes` itself is not a positive whole number.
`parseRecord(value)` does the same for an already-parsed value, and `parseCreator`, `parseCreativeWork`,
`parsePhysicalObject`, `parseListing`, `parseTransfer`, `parseRegistry` and `parseRecordOfType(type, value)` validate
one record type. **Parsing never throws for bad input.** It returns `{ ok: true, value }` or `{ ok: false, issues }`.

Each issue has a `path` (keys and indexes from the record root), a `code` and an English `message`. Codes are stable and
part of the API:

| Code | Meaning |
|---|---|
| `required` | A required field is missing |
| `unknownField` | A field the standard does not define (put extra data under `extensions`) |
| `invalidType` | Wrong JSON type, or the input is not an object |
| `invalidFormat` | The value does not match its format (UUID, timestamp, URL, EDTF date, money amount…) |
| `invalidValue` | Not one of the allowed values, or a forbidden key |
| `tooLong` / `tooShort` / `tooMany` | Text or list length limits |
| `outOfRange` | Number out of bounds |
| `duplicate` | Repeated entry where entries must be unique |
| `inconsistent` | Fields that contradict each other (dates out of order, edition number above size…) |
| `unsupportedSpecVersion` | Not a `0.2.x` record — reported alone, without field errors |
| `unknownRecordType` | `recordType` is unknown or reserved |
| `invalidJson` | From `parseRecordJson` only: the text is not JSON |
| `tooLarge` | The JSON text is over `maxBytes` (`parseRecordJson`), or an extension value is too deep, too big or holds too many values |

### Create and update records

```ts
import { createRecord, updateRecord } from '@terrestrialorigin/open-creator-standard';

const created = createRecord({
  recordType: 'creativeWork',
  title: 'Harbor at Dusk',
  creators: [{ name: 'Jane Smith' }],
});
// fills specVersion, id (random UUID v4), createdAt and updatedAt, then validates

if (created.ok) {
  const updated = updateRecord(created.value, { description: 'Acrylic study of the harbor.' });
  // keeps id, recordType, specVersion and createdAt; sets updatedAt; a field set to undefined is removed;
  // when the record has a revision, starts the next one linked to the previous
}
```

Both accept an optional `deps` argument, `{ idGenerator, clock }`, for deterministic ids and times in tests. The
defaults are `cryptoIdGenerator` (`crypto.randomUUID()`) and `systemClock`.

The factory does not deduplicate: two calls create two records with different ids. Guarding against a double-clicked
"save" is the app's job (for example, disable the button while saving, or keep the draft's id client-side).

### Publish

```ts
import { toPublicRecord } from '@terrestrialorigin/open-creator-standard';

const projection = toPublicRecord(record, { include: { prices: true, purchaseLinks: true } });
switch (projection.kind) {
  case 'public':    publish(projection.record); break; // a new, valid record; the input is not modified
  case 'notPublic': break;                              // visibility is not "public": nothing to publish
  case 'invalid':   report(projection.issues); break;   // the input record itself is not valid
}
```

Records and images are private unless their `visibility` is `public`. Only allowlisted fields are copied (SPEC.md §5).
Opt-in categories — `prices`, `sales`, `purchaseLinks`, `condition`, `provenance` — are off unless enabled. Private
notes, extensions, storage locations, seller SKUs, seller roles, shipping details, the parties to a transfer and order
numbers are never published. A listing names its seller only when `sellerRole` is `creator`, `consignee` or `agent`:
an `owner` may be a private collector. `DISCLOSURE_TABLES` lists the class of every field.

### Check a set of records

```ts
import { checkReferences } from '@terrestrialorigin/open-creator-standard';

const problems = checkReferences(records, { localRegistryId });
// [] when consistent; otherwise duplicate ids, references to ids missing from the set (danglingReference)
// and references to the wrong record type (referenceTypeMismatch). References into other registries are skipped.
```

### Checkout-safe SKUs

```ts
import { formatSku, isCheckoutSafeSku, normalizeSkuInput } from '@terrestrialorigin/open-creator-standard';

formatSku({ prefix: 'JS', serial: 427 });     // { ok: true, sku: 'JS00004275' }
isCheckoutSafeSku('JS00004275');              // true
isCheckoutSafeSku('JS00004271');              // false: the check digit catches the typo
normalizeSkuInput(' js-oooo-4275 ');          // 'JS00004275'
```

SKUs go on a seller's listing as an identifier `{ type: 'sku', value, assigner }`. Allocating the next serial needs
persistent state, so the app does it (atomically, so two devices never issue the same serial). The `sku` identifier
type accepts any string, so SKUs from other systems still validate.

### Dates

`parseEdtf('1985~')` and `edtfBounds(value)` read the standard's EDTF subset (SPEC.md §3.2), for example to sort
works by creation date.

### JSON Schema

```ts
import schema from '@terrestrialorigin/open-creator-standard/schema/0.2/record.schema.json' with { type: 'json' };
```

The files are generated from the TypeScript source. The rules JSON Schema cannot express (SPEC.md §8) are checked only
by code, so validating with a JSON Schema library alone accepts a few records this package rejects.

## Development

From the repository root:

| Command | What it does |
|---|---|
| `npm run typecheck` | Builds, then type-checks source, tests and scripts (`tsconfig.json`); integration tests import the built package by name |
| `npm run lint` | ESLint with type-aware rules (build first on a clean checkout) |
| `npm run build` | Compiles `src/` to `dist/` (`tsconfig.build.json`) |
| `npm run check:schema` | Fails when `schema/0.2/` differs from a fresh generation |
| `npm run validate` | Build, typecheck, lint, drift check, then unit and integration tests |

In this package, `npm run generate:schema` regenerates `schema/0.2/` after a schema change. Commit the result: the drift
check fails until you do.

Source layout: `src/records/` (record schemas), `src/common/` (shared value types), `src/edtf/`, `src/sku/`,
`src/validation/` (parsing, issues, reference checks), `src/factory/`, `src/disclosure/`, `src/jsonSchema/`. Unit tests
sit next to the code (`*.test.ts`); shared test builders are in `src/testSupport/`; integration tests (Ajv parity,
schema drift, the built package) are in `test/integration/`.
