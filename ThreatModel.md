# Threat model — Open Creator Standard

Living document. Each change that adds an attack surface adds its threats here and links the change that mitigates them.

## Scope: Open Creator Standard v0.2 (`add-open-creator-standard`)

The `open-creator-standard` package parses, validates, creates and projects artwork records. It does no I/O: no network,
no filesystem, no database. Records reach it from three places, all treated as untrusted:

- the owner's own app (typed by a user, possibly a volunteer at a gallery);
- an archive or public registry belonging to someone else (imported by UUID or URL in later stages);
- a file edited by hand.

Its outputs flow into places where mistakes are permanent or visible: public Git history, generated README and HTML
pages, printed certificates and labels, and sales channels.

## Assets

| Asset | Why it matters |
|---|---|
| Private record data: buyer identity, physical location, private notes, sale prices, unpublished images | Public Git history is effectively impossible to retract once cloned. A leak is permanent. |
| Integrity of records | Collectors and galleries rely on records to identify works. |
| Availability of consuming apps | A crafted record must not hang or crash the importer. |
| Trust in the standard | A validator that says "valid" must not be read as "authentic". |

## Threats and mitigations

| # | Threat | Mitigation in v0.2 | Residual risk / later stage |
|---|---|---|---|
| T1 | **Private data leaks into a public export.** A buyer name, location, private note, sale price or reference photo ends up in the public registry. | The public projection is an **allowlist**, not a denylist: a field appears only if classified public, or classified opt-in and explicitly enabled. Records and images are private unless marked `public`. Never-public fields (party identities, location, private notes) have no opt-in. Extensions are never projected in v0.2. A compile-time exhaustiveness check forces every new field to get a disclosure class; a test fails if the public form contains any field outside the allowlist. | Apps must still preview the first publication (later change). Free-text public fields (description) can still contain private text a user typed; the projection cannot detect that. |
| T2 | **Path traversal or SSRF via image locations.** An imported record points an image at `../../.ssh/id_ed25519`, `/etc/passwd`, `file:///…` or `http://169.254.169.254/…`. | `uri` must be either an `https:` URL or a relative path of safe segments (no `..`, no leading `/`, no `\`, no scheme, no percent-encoding, no empty segments). `http:`, `file:`, `data:` and other schemes are rejected. | An `https:` URL can still resolve to an internal address. Any consumer that fetches must apply SSRF checks at fetch time (resolve, block private ranges, cap size). Documented in SPEC.md; enforced in the later fetching change. |
| T3 | **Markup or script injection.** A title or description contains HTML, Markdown or a script that executes when rendered in a README, web page or PDF. | All text fields are defined as **plain text**; the standard has no HTML or Markdown fields. Control characters are rejected (tab, line feed and carriage return are allowed only in multi-line fields). SPEC.md requires renderers to escape for their output format. | Escaping is the renderer's job (README generator, label and certificate PDFs) in later changes. |
| T4 | **Denial of service through oversized or deeply nested input.** Huge strings, huge arrays, deeply nested extension values, or regex backtracking. | Every string has a maximum length and every array a maximum size. Extension values are limited in depth and serialized size. All regular expressions are linear (no nested quantifiers) and run only after length limits pass. | Callers should cap raw input size before `JSON.parse` (documented). |
| T5 | **Prototype pollution.** Keys such as `__proto__` or `constructor` in extension values, merged into objects later. | Records are strict (unknown keys rejected). Extension namespace keys must match a dotted-namespace pattern, which excludes `__proto__`. Keys named `__proto__`, `constructor` and `prototype` are rejected anywhere in a record: the parser scans the whole input for such own keys before validation (Zod's `z.record` would otherwise drop an own `__proto__` key silently). The library copies with object spread or `Object.fromEntries`, never `Object.assign` into existing objects. | — |
| T6 | **Spoofed identity or authorship.** A record claims to be an artist's work, or reuses another registry's UUID. | v0.2 states plainly that validation checks shape, not truth: a UUID is an identifier, not proof. Imported records keep their origin registry so provenance stays visible. | Signatures, timestamps and key association arrive in Stage 1 (Trust & Verification). |
| T7 | **Predictable or colliding identifiers.** | IDs come from `crypto.randomUUID()` (a cryptographically secure source) behind an injectable generator; never `Math.random`. | — |
| T8 | **SKUs treated as secrets.** Someone assumes hiding a barcode protects inventory. | SPEC.md states that SKUs and barcodes are identifiers, not access controls; any inventory change must be authorized by the app. | Authorization is enforced in the apps (later changes). |
| T9 | **Money rounding errors** corrupt prices or payouts. | Amounts are decimal strings, never floating-point numbers. | Arithmetic belongs to apps; they must use decimal arithmetic. |
| T10 | **Supply-chain compromise** through dependencies. | One runtime dependency (`zod`), exact versions pinned, lockfile committed. | Periodic dependency review. |

## Personal data (GDPR)

| Data | Where | Handling |
|---|---|---|
| Artist name, alternate names, birth/death year, nationality, website | `creator` record | Public only if the creator record is marked public. No contact details, postal addresses or payment details exist in the standard; apps keep those in their private stores. |
| Buyer / recipient identity | `transfer` parties | Never part of the public projection. Stored only in the owner's private records. |
| Seller identity | listing `seller` | Published only when `sellerRole` is `creator`, `consignee` or `agent`. An `owner` (possibly a private collector reselling a work) or a listing without a role is never named. |
| Physical location of a work | `physicalObject` | Never public (it reveals where valuable objects are kept). |
| Photographer credit | image metadata | Public only with the image. |

Erasure and export of personal data are app responsibilities (later changes). The standard keeps personal data
fields minimal and separable so apps can honour both.
