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
| T10 | **Supply-chain compromise** through dependencies. | Few runtime dependencies (`zod`; from v0.3 also `@noble/ed25519`, `@noble/hashes`, `@scure/base` and `canonicalize`, all without further dependencies, the crypto ones audited), exact versions pinned, lockfile committed. | Periodic dependency review. |

## Scope: certificates and signing, v0.3 (`add-certificate-signing`)

Signed certificates and per-registry status lists, verified by anyone without our service. Research:
`docs/research/certificate-practice-research.md` and `docs/research/certificate-signing-research.md`. The verifier's
own threats (fetching, rate limiting, UI wording, WordPress hosting) go into the certificate-verifier repo's threat
model; the rules below are the standard's part.

| ID | Threat | Mitigation | Residual risk |
|---|---|---|---|
| T11 | **Fabricated works in a cloned registry.** A forger clones an artist's public registry repo, adds a record for a work the artist never made, and prints a certificate for it. | Certificates are signed, and verified against the key published under the creator's DID, never against a key or record found next to the certificate. A clone cannot sign as the artist; a clone with its own key has a different DID (and a different SCID under did:webvh), which verifiers display. `did:key` issuers count only in test mode. | A lookalike domain and DID. Verifiers show the identity (domain, SCID fingerprint); the artist's site, galleries and profiles link the real DID. |
| T12 | **Lookalike verification site.** The QR code on a forged certificate opens a fake "verification" page. | The QR target is a claim, not evidence. Certificates print the plain verifier address and number so buyers can type them. Verification depends on the signature and the issuer's DID, not on any site; the verifier is open source and the spec lets anyone build one. | User education: a green tick from an unknown site means nothing. |
| T13 | **Copied genuine certificate attached to a fake object.** | The signed snapshot is specific (dimensions, edition number, inscriptions via the registry), photos are bound by SHA-256, an optional physical binding (label, NFC tag) is recorded, and status reflects destroyed or replaced certificates. SPEC.md says a certificate proves who attested what, not that an object is the one described. | Inherent: a signature binds a statement, not a physical object. |
| T14 | **Signing-key theft.** A stolen key signs backdated certificates. | Keys rotate and are revoked through the DID (did:webvh log); a revoked key gives `keyRevoked`, never `current`. `proof.created` is treated as a claim, not evidence. SPEC custody rule: private keys never sit on a WordPress server or on our service; artists sign on their own device. | Until trusted timestamps (later change), revoking a key casts doubt on every certificate it signed; retired keys show a warning. |
| T15 | **Signature confusion.** Two implementations hash different bytes (Unicode normalization, number formatting, duplicate keys, PHP turning `{}` into `[]`), or a verifier checks transformed data instead of what was signed. | The signable profile (ASCII keys, NFC, bounded numbers, no empty objects), duplicate keys rejected before parsing, verification over the raw input minus `proof`, strict Ed25519 (no ZIP-215 relaxations), small-order keys rejected, and public test vectors (positive and negative) every implementation runs. | Edge-case divergence in third-party Ed25519 libraries; the negative vectors catch the known cases. |
| T16 | **Status suppression or rollback.** A host withholds the status list or serves an old one in which a revoked certificate is still clean. | A certificate is `current` only with a verified, unexpired status list from its issuer and registry; anything else is `statusUnavailable`, never `current`. Lists carry `sequence` and `validUntil`; `checkStatusListSuccession` refuses removing or changing final entries. | A verifier without a cached newer list cannot detect a rollback within `validUntil`. |
| T17 | **Status lookups reveal who checks what.** | One status list per registry, always fetched whole; no per-certificate status URLs; entries hold no personal data. | The artist's host sees that someone checked that artist. |
| T18 | **Enumerating certificates through a verifier.** | Certificate numbers carry 40 random bits, never a counter. | Verifiers must rate-limit lookups (verifier change). |
| T19 | **Personal data in widely copied signed records.** A signed certificate cannot be edited or erased once copied. | No owner, buyer, price, insurance value, location or private-notes field exists on certificates or status entries; strict validation rejects them. The only person named is the issuing creator, in their public role. | Free text (`statement`, a status `note`) could still contain personal data a user typed; apps should warn. |
| T20 | **Resource exhaustion through crafted signed input.** | The 1 MiB input limit, the existing depth limit, at most 10,000 status entries, fixed-length proof values and keys checked before decoding, and a bounded duplicate-key scan. | None beyond T4. |
| T21 | **Overclaiming.** "Current" read as "authentic". | Result states never say authentic, genuine or guaranteed; SPEC.md gives wording rules (state what was checked, never colour alone, "not found" is not "fake"). | Wording in third-party verifiers. |

## Personal data (GDPR)

| Data | Where | Handling |
|---|---|---|
| Artist name, alternate names, birth/death year, nationality, website | `creator` record | Public only if the creator record is marked public. No contact details, postal addresses or payment details exist in the standard; apps keep those in their private stores. |
| Buyer / recipient identity | `transfer` parties | Never part of the public projection. Stored only in the owner's private records. |
| Seller identity | listing `seller` | Published only when `sellerRole` is `creator`, `consignee` or `agent`. An `owner` (possibly a private collector reselling a work) or a listing without a role is never named. |
| Physical location of a work | `physicalObject` | Never public (it reveals where valuable objects are kept). |
| Photographer credit | image metadata | Public only with the image. |
| Issuing artist's name and DID | `certificate.issuer`, status list `issuer` | Signed and published with the certificate by design: the artist's public role. Nothing else personal can appear on a certificate or a status entry (T19). |

Erasure and export of personal data are app responsibilities (later changes). The standard keeps personal data
fields minimal and separable so apps can honour both.
