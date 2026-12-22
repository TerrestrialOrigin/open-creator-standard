# Certificate signing research for OCS v0.3

Desk research for the signed **certificate of authenticity** planned for Open Creator Standard v0.3.
Sources accessed 2026-12-21. Status dates come from the sources themselves. Package versions and dates come
from the npm registry API (`registry.npmjs.org`) and the Packagist API (`repo.packagist.org`), queried the same day.

**Unconfirmed** marks a claim that this research could not check against a primary source.

## Summary: how the findings change the working plan

| Working plan item | Verdict |
|---|---|
| Ed25519 over RFC 8785 (JCS) canonical JSON | **Confirm, with one improvement.** Use the W3C `eddsa-jcs-2022` cryptosuite rather than signing the JCS bytes directly. It is exactly Ed25519 + JCS, but it also signs the proof metadata (key reference, purpose, creation time). It is a W3C Recommendation and has test vectors. |
| Public key published in the registry and on the artist's website | **Improve.** A key copied into the registry is not a trust anchor, because a forger who clones the registry can swap the key. Identify the artist by a DID that binds the key to the artist's domain, and preferably to a self-certifying history (`did:webvh`). The registry should only *point* to the DID. |
| Artist hosts via a WordPress plugin | **Change the path.** Do not depend on `/.well-known/`. WordPress's own documented nginx config denies every dot-path (§3.6). Serve everything from normal paths through WordPress routes, with CORS headers. |
| Browser verifier on WebCrypto | **Add a fallback.** WebCrypto Ed25519 has been Baseline *newly available* only since 2025-05-29. The project's target is Baseline *widely*, which needs a pure-JS fallback (`@noble/ed25519` or `@noble/curves`) until about November 2027. |
| PHP on the WordPress side | **Feasible for verification.** `sodium_crypto_sign_verify_detached` is available on every WordPress site, because core loads the `sodium_compat` polyfill. Maintained PHP JCS libraries need PHP 8.2+, though, while WordPress still supports PHP 7.4. |
| Defeat copied genuine certificates | **Not solvable by signatures alone.** A signature proves who issued a statement, not which physical object it describes. Mitigations are physical binding, status and provenance (§8). |
| Verification without our service | **Achievable**, if the creator's key history is self-certifying and mirrored (`did:webvh` log in the registry's canonical and mirror locations) and certificates are timestamped (OpenTimestamps). |
| (not in the plan) Trusted timestamps | **Add them.** Without a trusted time, a key compromise invalidates every certificate ever signed with that key (Controlled Identifiers §5.5.1, see §3.5). |

---

## 1. W3C Verifiable Credentials 2.0, Data Integrity 1.0 and `eddsa-jcs-2022`

### 1.1 Status

All of the following are **W3C Recommendations dated 15 May 2025**, from the Verifiable Credentials Working Group:

| Specification | URL |
|---|---|
| Verifiable Credentials Data Model v2.0 | https://www.w3.org/TR/vc-data-model-2.0/ (REC-vc-data-model-2.0-20250515) |
| Verifiable Credential Data Integrity 1.0 | https://www.w3.org/TR/vc-data-integrity/ (REC-vc-data-integrity-20250515) |
| Data Integrity EdDSA Cryptosuites v1.0 | https://www.w3.org/TR/vc-di-eddsa/ (REC-vc-di-eddsa-20250515) |
| Controlled Identifiers v1.0 (key documents, Multikey) | https://www.w3.org/TR/cid-1.0/ (REC-cid-1.0-20250515) |
| Bitstring Status List v1.0 | https://www.w3.org/TR/vc-bitstring-status-list/ |

VC DM 2.0 §5.13 names two securing mechanisms: Data Integrity, and "Securing Verifiable Credentials using JOSE and
COSE". The JOSE/COSE spec's own status date was not checked separately (**unconfirmed**).

### 1.2 The proof object

From Data Integrity §2.1 and §3.1, and EdDSA Cryptosuites §2.2.1:

| Property | Rule |
|---|---|
| `type` | Required. `"DataIntegrityProof"`. |
| `cryptosuite` | Required for `DataIntegrityProof`. `"eddsa-jcs-2022"` (or `"eddsa-rdfc-2022"`, the RDF variant). |
| `proofPurpose` | Required. A certificate uses `"assertionMethod"`: "a proof can only be used for making assertions, for example signing a verifiable credential". |
| `verificationMethod` | Optional in the data model, but needed in practice. A URL to the key: a DID URL or an HTTPS URL with a fragment. |
| `created` | Optional. An XML Schema `dateTimeStamp`, which is compatible with OCS's RFC 3339 `Z` timestamps. |
| `proofValue` | Required for `DataIntegrityProof`. Multibase, base58-btc (`z` prefix), of the 64-byte Ed25519 signature. |
| `id`, `expires`, `domain`, `challenge`, `nonce`, `previousProof` | Optional. `id` and `previousProof` build proof chains, for example a gallery or estate endorsing the artist's proof. |

`proof` may also be an array (a "proof set"), so several parties can sign the same record independently.

Example from the spec (vc-di-eddsa B.3, abridged):

```json
"proof": {
  "type": "DataIntegrityProof",
  "cryptosuite": "eddsa-jcs-2022",
  "created": "2023-02-24T23:36:38Z",
  "verificationMethod": "did:key:z6MkrJVnaZkeFzdQyMZu1cgjg7k1pZZ6pvBQ7XJPt4swbTQ2#z6MkrJVnaZkeFzdQyMZu1cgjg7k1pZZ6pvBQ7XJPt4swbTQ2",
  "proofPurpose": "assertionMethod",
  "proofValue": "z2HnFSSPPBzR36zdDgK8PbEHeXbR56YF24jwMpt3R1eHXQzJDMWS93FCzpvJpwTWd3GAVFuUfjoJdcnTMuVor51aX"
}
```

### 1.3 Sign and verify algorithm (`eddsa-jcs-2022`, vc-di-eddsa §3.3)

**Create proof**
1. Copy the proof options into `proof`. If the document has `@context`, copy it into `proof.@context`.
2. Proof configuration (§3.3.5): check `type` and `cryptosuite`, check that `created` is a valid datetime, then
   `canonicalProofConfig = JCS(proofOptions)`.
3. Transformation (§3.3.3): `transformedDocument = JCS(unsecuredDocument)`.
4. Hashing (§3.3.4): `hashData = SHA-256(canonicalProofConfig) || SHA-256(transformedDocument)`. The proof-config
   hash comes **first**. The result is 64 bytes.
5. Serialization (§3.3.6): `signature = Ed25519-sign(privateKey, hashData)` (pure Ed25519, RFC 8032), which is
   exactly 64 bytes.
6. `proof.proofValue = "z" + base58btc(signature)`, then attach `proof` to the document.

**Verify proof** (§3.3.2): remove `proof` from the document and `proofValue` from a copy of the proof. If
`proof.@context` is present, the document's `@context` must start with the same values in the same order. Then
rebuild `hashData` as above, resolve `verificationMethod` to a public key, and run Ed25519 verify. Data Integrity
also requires checking that the key is authorized for `proofPurpose`. That check is the "retrieve verification
method" algorithm in Controlled Identifiers §3.3: dereference the controller document, check `id` and `controller`,
and check that the key is listed under `assertionMethod`.

Because the hash covers the proof configuration, the signature also binds `verificationMethod`, `proofPurpose` and
`created`. Signing raw JCS bytes, as in the working plan, would leave those unsigned.

### 1.4 Does the JCS variant need JSON-LD processing?

**No.** The JCS variant never expands JSON-LD. `@context`, when present, is only copied into the proof and compared as
static strings (§3.3.2 step 4).

- Data Integrity §2.4.2: "Implementations that do not intend to use JSON-LD processing MAY choose to not include an
  @context declaration at the top-level of the document. However, if an @context declaration is not included,
  extensions (such as the addition of new properties) related to this specification or corresponding cryptosuites
  MUST NOT be made."
- VC DM 2.0 §6.3 defines "type-specific credential processing" that "doesn't require a JSON-LD software library". It
  still requires checking that the `@context` values are the expected ones, in the expected order.

### 1.5 Can OCS use Data Integrity proofs on its own records without the VC model?

**Yes.** Data Integrity §1: "While this specification primarily focuses on verifiable credentials, the design of this
technology is generalized, such that it can be used for other use cases. In these instances, implementers are
expected to perform their own due diligence and expert review." Its Example 1 and Example 2 secure a plain JSON
object (`{"myWebsite": …}`) with `eddsa-jcs-2022` and no `@context`. Example 2 uses an HTTPS verification method
(`https://di.example/issuer#z6Mk…`), which shows that DIDs are not mandatory: a Controlled Identifiers document
served over HTTPS is enough.

### 1.6 Test vectors and implementations

- **vc-di-eddsa Appendix B.3** gives a full `eddsa-jcs-2022` vector: a key pair (`z6MkrJVnaZkeFzdQyMZu1cgjg7k1pZZ6pvBQ7XJPt4swbTQ2`),
  the canonical document, both hashes (`59b7cb62…` for the document and `66ab154f…` for the proof config), the hex
  and base58 signature, and the signed credential (Example 39).
- **Our check:** a 60-line script using only Node's `crypto` (Ed25519) and a minimal JCS implementation verified
  B.3 Example 39 (`true`). It also showed that **Data Integrity Example 2 is illustrative only**: its `proofValue`
  decodes to 65 bytes, which is not a valid Ed25519 signature. Do not use it as a test vector.
- **W3C interoperability suite:** https://w3c.github.io/vc-di-eddsa-test-suite/ (report dated 20 Dec 2026) lists
  `eddsa-jcs-2022` implementations from apicatalog.com, Digital Bazaar, Grotto Networking, OpSecId and bovine. Many
  issuer and verifier pairs show network or timeout failures in the live report, so it shows who implements the
  suite rather than clean interoperability.
- **JavaScript library:** `@digitalbazaar/eddsa-jcs-2022-cryptosuite` 1.0.0 (2024-11-08, BSD-3-Clause, about 9.6k
  weekly downloads) is used through `jsonld-signatures` with a JSON-LD document loader. That is heavyweight for a
  framework-free standard. The algorithm is small enough to implement directly (§1.3) and test against B.3.
- `didwebvh-ts` (§3.2) ships its own `eddsa-jcs-2022` implementation on `@noble/curves` and `json-canonicalize`.

### 1.7 Options compared

| | A. OCS certificate *is* a VC 2.0 | B. OCS record + Data Integrity proof | C. Custom detached signature (raw JCS, or JWS) |
|---|---|---|---|
| Record shape | Wrapped: `@context` (VC v2 first), `type`, `issuer`, `credentialSubject` (the OCS data), `validFrom` | Unchanged OCS record plus a `proof` member | Unchanged record plus a sidecar, or a JWS envelope |
| JSON-LD burden | An OCS JSON-LD context to publish and version. Every term mapped, or left to the v2 context's issuer-dependent `@vocab`, which VC DM 2.0 says SHOULD NOT be used in production. | None. Omit `@context`; no extensions to Data Integrity terms. | None |
| Standard and vectors | Full W3C stack; wallets and VC verifiers can read it | Same proof format, crypto and vectors as A | None for raw JCS signing. JWS (RFC 7515/7797) has mature libraries but signs base64url bytes, so the readable copy and the signed copy can drift. |
| Generic tooling | VC verifiers say "valid" for any issuer; the trust decision stays OCS-specific | Data Integrity libraries can verify it; VC wallets will not accept it as a credential | Custom code everywhere |
| Status lists | Bitstring Status List slots in natively | Can reuse any status design | Custom |
| Risk | Larger spec surface, JSON-LD expertise, heavier verifiers | "Own due diligence" for a non-VC use | Reinventing signed-data mistakes, no interoperability |

**Recommendation:** use option **B**. Put a `DataIntegrityProof` with `eddsa-jcs-2022` and `proofPurpose:
"assertionMethod"` on the OCS certificate record, with no `@context` in v0.3. This keeps the standard framework-free,
reuses a W3C Recommendation and its vectors, and leaves option A open: an OCS certificate can later become the
`credentialSubject` of a VC once an OCS JSON-LD context exists. Implement the cryptosuite in the OCS package itself
(JCS + SHA-256 + Ed25519 + base58btc), test it against B.3, and publish OCS-specific vectors.

---

## 2. RFC 8785 — JSON Canonicalization Scheme (JCS)

### 2.1 Status and rules

RFC 8785 (June 2020) is **Informational** and comes from the Independent Submission stream, not the IETF Standards
Track (https://www.rfc-editor.org/rfc/rfc8785.html). It is nonetheless what `eddsa-jcs-2022`, `did:webvh` and many
signing systems build on.

| Topic | RFC 8785 rule | Pitfall |
|---|---|---|
| Input | Must be I-JSON (RFC 7493) | — |
| Duplicate keys | "JSON objects MUST NOT exhibit duplicate property names." | `JSON.parse` and PHP `json_decode` silently keep the **last** duplicate, so the canonicalizer never sees the first one. The `canonicalize` README warns about this. A parser that keeps the *first* duplicate would verify different content. |
| Numbers | Must be IEEE 754 doubles, serialized per ECMAScript `Number.prototype.toString` (ECMA-262 §7.1.12.1) | Exponent forms appear outside `1e-6 ≤ |x| < 1e21` (`1e+21`, `1e-7`). PHP's `json_encode` formats differently (`1.0e-6`), and its output depends on the `serialize_precision` ini setting. |
| −0 | Serialized as `0` | Harmless for OCS: dimensions are positive. |
| NaN, Infinity | Not allowed; must error | `JSON.stringify` maps them to `null`. A naive canonicalizer would sign `null`. |
| Large integers | Above 2^53 they lose precision. The RFC recommends putting such numbers in strings. | PHP `json_decode` turns big integers into floats unless `JSON_BIGINT_AS_STRING` is set. |
| Strings | Minimal escaping (`\"`, `\\`, `\b\t\n\f\r`, other control characters as lowercase `\u00xx`). Everything else is literal UTF-8. | PHP `json_encode` escapes `/` and non-ASCII characters by default. |
| Unicode | **No normalization** ("JCS-compliant string processing does not take this into consideration"). Lone surrogates must cause an error. | NFC and NFD forms of "é" sign differently. Any system that renormalizes text in transit breaks the signature. |
| Key order | Sorted by UTF-16 code units, recursively. Array order is kept. | PHP `ksort` and byte-wise sorts order UTF-8 bytes, which differs from UTF-16 for characters above U+FFFF. |
| Whitespace | None between tokens | — |
| Empty object | `{}` | PHP `json_decode($json, true)` turns `{}` into `[]`, so the canonical form becomes `"[]"` and the signature breaks. |

### 2.2 Maintained implementations

The implementation list is https://github.com/cyberphone/json-canonicalization, which also has `testdata/`, the
reference vectors.

| Package | Language | Latest | Released | Notes |
|---|---|---|---|---|
| `canonicalize` (erdtman) | JS/TS | 5.1.0 | 2026-09-18 | Apache-2.0, no dependencies, ESM, types included, Node ≥ 22, about 7.8M weekly downloads. Source checked: throws on NaN, Infinity and lone surrogates (`String.prototype.isWellFormed`, Baseline widely since 2026-04-24), sorts with the default UTF-16 comparator, and serializes numbers with `JSON.stringify` (correct for finite numbers). Honours `toJSON` and drops `undefined` members, like `JSON.stringify`. |
| `json-canonicalize` (snowyu) | JS/TS | 3.0.1 | 2026-09-10 | MIT, no dependencies, about 395k weekly downloads. Used by `didwebvh-ts`. |
| `accredifysg/php-json-canonicalize` | PHP | v1.1.1 | 2026-11-03 | Requires **PHP ^8.2**, ext-mbstring. README: cyberphone vectors as a submodule (22/22), 5,000 differential cases against the JS reference, a dedicated ES6 number formatter, refuses duplicates, lone surrogates, NaN and `1e400`, needs `stdClass` or its own `JsonObject` for empty objects. 0 stars; the results are self-reported. |
| `truschery/kanon` | PHP | v1.0.1 | 2026-03-12 | Requires PHP ^8.2. Not reviewed in depth. |
| `root23/php-json-canonicalization` | PHP | 1.0.1 | 2023-09-27 | PHP ≥ 8.0. Most downloaded (about 287k), but 1 star, no stated vector coverage, and no release since 2023. |
| `mmccook/php-json-canonicalization-scheme` | PHP | 1.0.0 | 2023-08-07 | Single release. |

### 2.3 Issues given OCS's data shapes

- **Money** is already a decimal string, so no issue.
- **Dimensions and other small decimals** serialize identically in JS and in a correct PHP formatter, as long as they
  stay inside the fixed-notation range and in the safe-integer range.
- **Free text** (titles, descriptions, inscriptions) is where Unicode normalization matters. Typed or pasted text can
  arrive as NFD, for example from macOS.
- **Extension values** may contain arbitrary keys (non-ASCII ordering issues) and empty objects (the PHP issue).
- **Zod** can transform input through defaults, coercion or stripping. Verifying over Zod's *output* instead of the
  raw parsed input would verify something other than what was signed.

**Recommendation:** define a **signable profile** that the OCS validator enforces on every signed record:

1. Object keys are ASCII only.
2. No duplicate keys. The OCS parser already scans raw input for dangerous keys (ThreatModel T5); extend that scan to
   catch duplicates before `JSON.parse` collapses them.
3. Strings are well-formed (no lone surrogates) and in NFC.
4. Numbers are safe integers, or decimals with at most 6 fraction digits and magnitude below 10^15, so exponent forms
   never occur.
5. No empty objects.

Verify the signature over the raw parsed JSON minus `proof`, then run schema validation. Use `canonicalize` in
TypeScript. For PHP, either require PHP 8.2+ and use `accredifysg/php-json-canonicalize`, or write a small
profile-restricted canonicalizer that works on PHP 7.4. Either way, run it against the cyberphone vectors and the
OCS vectors.

---

## 3. Key discovery and identity

### 3.1 did:web

- **Status:** a W3C Credentials Community Group report, not a W3C standard. No date is shown
  (https://w3c-ccg.github.io/did-method-web/). IANA lists `did.json` as a **provisional** well-known URI (registered
  2023-01-31).
- A W3C **DID Methods Working Group** was chartered from 13 Nov 2026 to 3 Nov 2028
  (https://www.w3.org/groups/wg/didm/charters/active/). Search results say it lists did:key, did:web, did:webplus,
  did:webs and did:webvh as candidate inputs for its ephemeral and web-based methods. The charter page returned
  HTTP 503 during this research, so the exact deliverables are **unconfirmed**.
- DID Core v1.1 is a **Candidate Recommendation Draft dated 16 Dec 2026** (https://www.w3.org/TR/did-1.1/).
- **Resolution:** `did:web:example.com` resolves to `https://example.com/.well-known/did.json`.
  `did:web:example.com:user:alice` resolves to `https://example.com/user/alice/did.json`. A port is written `%3A`.
  HTTPS is required, IP addresses are not allowed, and the resolver checks that the document `id` equals the DID. For
  browser resolution the spec recommends `Access-Control-Allow-Origin: *`.
- **Update** means editing `did.json`. **Deactivate** means removing it. There is **no history**. Security relies on
  DNS and TLS at verification time, and on the security of the web host. A lapsed domain can be bought by anyone, who
  can then publish their own keys under the artist's DID.

### 3.2 did:webvh (did:web + verifiable history)

- **Status:** a Decentralized Identity Foundation (DIF) specification, **v1.0** (https://identity.foundation/didwebvh/v1.0/).
  The editor's draft has moved on. DIF ratification status and date are **unconfirmed**. Implementations exist in
  TypeScript, Python, Rust, Java and Dart. `didwebvh-ts` 3.2.1 (2026-12-02, Apache-2.0, about 13.6k weekly
  downloads) depends on `@noble/curves`, `@noble/hashes`, `@scure/base`, `json-canonicalize` and `did-resolver`.
- **What it adds:**
  - A `did.jsonl` log of every DID document version, each entry signed. Log entries and witness proofs must use
    **exactly `eddsa-jcs-2022`**, the cryptosuite recommended in §1.
  - A **SCID** (self-certifying identifier, derived from the first log entry) embedded in the DID:
    `did:webvh:{SCID}:example.com`.
  - Optional **pre-rotation** (`nextKeyHashes`), **witnesses** and **watchers**.
  - **Portability:** a DID created with `portable` set can move to another domain and keep its SCID and history.
  - Resolution of historical versions by `versionId` or `versionTime`.
- **Resolution** uses the same URL transformation as did:web, but fetches `did.jsonl` (for example
  `https://example.com/dids/issuer/did.jsonl`). A did:web `did.json` can be published alongside for did:web-only
  clients; those clients lose the history checks.
- **Why it matters for OCS:**
  - A domain hijacker or a forger cannot extend the log without the update keys, and cannot reuse the SCID. Their
    DID will differ.
  - Old certificates remain checkable against the key that was valid at their time.
  - The log is self-verifying, so a copy in the artist's public registry repo, or on our service, can be checked
    without trusting whoever serves it. One limit remains: a mirror can **withhold** recent entries, such as a key
    revocation. Prefer the canonical location for freshness.

### 3.3 did:key

- **Status:** CCG draft "v0.9", no date (https://w3c-ccg.github.io/did-key-spec/).
- **Encoding:** `did:key:z6Mk…` is multicodec `0xed01` + the 32-byte Ed25519 key, base58-btc.
- **"This DID Method does not support updating the DID Document"** and does not support deactivation or rotation.
  The spec discourages long-term use.
- **Use in OCS:** test vectors and ephemeral keys only. It is not suitable as an artist identity.

### 3.4 Plain JWK / JWKS at a `.well-known` URI

- RFC 8615 (https://www.rfc-editor.org/rfc/rfc8615.html): new well-known URIs are registered in an IANA registry by
  **Specification Required**. Open standards get "permanent" status; others get "provisional". The RFC also warns
  that administrators can be unaware of hidden directories, so an attacker with write access could change their
  contents unnoticed (§4.4).
- **IANA registry** (https://www.iana.org/assignments/well-known-uris/, checked as CSV):

  | Suffix | Status |
  |---|---|
  | `did.json` | provisional |
  | `did-configuration.json` (DIF domain linkage) | provisional |
  | `webfinger` | permanent |
  | `host-meta` | permanent |
  | `security.txt` | permanent |
  | `scitt-keys` (RFC 9943) | permanent |
  | `nostr.json` | provisional |
  | `jwks` / `jwks.json` | **not registered**; a convention only |

- An OCS suffix such as `/.well-known/ocs` could be registered as provisional by citing the OCS specification.
- A JWK Set (RFC 7517) has `kid` but no standard way to express key history, rotation or revocation. A removed key
  is simply gone.

### 3.5 Rotation and revocation

| Mechanism | Rotation | Revocation | Old signatures after rotation |
|---|---|---|---|
| did:web | Edit `did.json` | Remove the key, or mark it `revoked` (CID) | Only if the old key stays in the document. CID §2.3: a referenced method "absent from the latest controlled identifier document" is "considered invalid or revoked". |
| did:webvh | A signed log entry; optional pre-rotation | Log entry | Yes: resolve `versionTime` at signing time |
| did:key | Impossible: a new key is a new DID | Impossible | n/a |
| JWKS | Edit the file | Remove the key | Only if kept, and no semantics are defined |

**Controlled Identifiers v1.0** (https://www.w3.org/TR/cid-1.0/) defines `revoked` (a datetime after which the key
"MUST NOT be used") and `expires`. On revocation it says revocation "cannot retroactively adjust previous
versions", and that verifiers decide whether to accept proofs made before the revocation. §5.5.1 warns that, without
"a reliable way to determine the time … that existed" when a statement was made, a stolen key can produce backdated
signatures, so "the only safe course is to disallow any consideration of state with respect to time, except the
present moment". This is the case for trusted timestamps (§5). The proof's `created` value is the signer's own
claim and does not prove anything.

### 3.6 Can a typical WordPress site serve `/.well-known/`?

**Not reliably.**

- **Apache** with WordPress's standard `.htaccess` serves real files and passes missing paths to `index.php`, so both
  a static file and a plugin rewrite route usually work.
- **nginx:** WordPress's own documented config contains `location ~ /\. { deny all; }`, with no exception for
  `.well-known`, ahead of `try_files $uri $uri/ /index.php?$args;`
  (https://developer.wordpress.org/advanced-administration/server/web-server/nginx/).
- The WordPress **ActivityPub plugin**, which needs `/.well-known/webfinger`, has recurring support threads about
  exactly this. Hosts on nginx, behind CDNs or caches, or reserving `.well-known` for Let's Encrypt return 404, and
  one host refused to add a broad `/.well-known` rule
  (https://wordpress.org/support/topic/activitypub-nginx/, https://github.com/Automattic/wordpress-activitypub/discussions/446).
- Static files usually lack CORS headers. A cross-origin verifier, such as our standalone app, needs
  `Access-Control-Allow-Origin: *`.
- How many hosts are affected is **unconfirmed**; no survey was found.

The safer pattern is a **path-based** location served by a WordPress rewrite route, which works wherever pretty
permalinks work. Either `did:web:artist.example:ocs` (resolves to `https://artist.example/ocs/did.json`) or
`did:webvh:{SCID}:artist.example:ocs` (resolves to `https://artist.example/ocs/did.jsonl`). PHP sets the CORS and
content-type headers. The plugin should self-test the route through a loopback request and report the result in
Site Health. `/.well-known/` can be an optional extra.

### 3.7 Fit for "own website and/or our hosted service"

- **Own site only:** did:webvh path-based on the artist's domain. Verification works without our service.
- **Hosted only:** `did:webvh:{SCID}:host.example:artists:{slug}`, created portable, so the artist can later move to
  their own domain without breaking old certificates. Mirror the log into the artist's public registry repo. If our
  service disappears, the signature and history still verify from the mirror. What is lost is the human anchor: the
  link between "this SCID" and "this artist".
- **Both:** one DID with a single canonical location. The other locations are mirrors listed in the OCS `registry`
  record's `locations[]` (`canonical` / `mirror`). The two roles map naturally onto the log's canonical copy and its
  watchers.

**Recommendation:** OCS certificates reference keys by **DID URL**. Creators **SHOULD** use **did:webvh**
(path-based, portable, pre-rotation on), with a did:web `did.json` published alongside. Verifiers MUST support
did:webvh and did:web; did:key is for tests only. Keys appear as `Multikey` under `assertionMethod`. The registry
record names the DID and never carries the key as a trust anchor. If did:webvh proves too heavy in the prototype,
fall back to path-based did:web. In that case keep retired keys in the document with `expires` (not `revoked`),
and anchor every `did.json` version with OpenTimestamps in the Git registry.

---

## 4. Certificate status and revocation

### 4.1 W3C Bitstring Status List v1.0

**W3C Recommendation, 15 May 2025** (https://www.w3.org/TR/vc-bitstring-status-list/).

- **Entry:** a credential carries `credentialStatus` of type `BitstringStatusListEntry` with `statusPurpose`,
  `statusListIndex` and `statusListCredential` (a URL).
- **List:** the list itself is a **VC** (`BitstringStatusListCredential`) whose `encodedList` is a GZIP-compressed,
  multibase base64url bitstring. It must be at least 16 KB uncompressed (**131,072 entries**). Indexes should be
  assigned randomly.
- **Purposes:** `revocation` (permanent), `suspension` (reversible), `refresh` and `message`.
- **Privacy:** "herd privacy" comes from many credentials sharing one list. A list per credential lets the issuer
  track who checks what. The spec recommends caching, CDNs not run by the issuer, and Oblivious HTTP.
- **Offline:** holders may "staple" the list. An optional `ttl` and `validFrom`/`validUntil` define freshness. A
  `timestamp` query parameter can fetch the list as it was at a point in time.

### 4.2 A simpler option: status from the registry's canonical location

A single per-registry status document, signed with the same Data Integrity proof, lists the certificate IDs that are
revoked or superseded. Each entry has a date and a reason code. The document is served from the canonical location
and its mirrors, and kept in the Git registry, which gives it an auditable history.

| | Bitstring Status List | Registry status document |
|---|---|---|
| Requires the VC model | Yes: the list is a VC | No |
| Size for a typical artist (≤ thousands of works) | 16 KB minimum before compression (tiny when gzipped and mostly zeros) | Small: only revoked IDs |
| Privacy | Herd privacy within one issuer's list | Same: the whole file is fetched, and the host learns only "someone checked artist X" |
| Offline | Stapling, `ttl`, validity window | The same can be specified: `validUntil`, stapling |
| Audit trail | Not built in | Git history and OpenTimestamps anchors |
| Ecosystem | VC verifiers understand it | OCS only |

**The limit of both:** the artist's host sees the IP address of everyone who checks, unless a cache or proxy sits in
between. If our hosted verifier proxies the fetches, *we* learn who checks what. Proxy only as a fallback, and never
log record IDs (GDPR data minimization). Per-certificate status URLs must never be used.

**Recommendation:** in v0.3, use a signed **registry status document** fetched whole, with `validUntil` and stapling
allowed. A verifier that cannot fetch status reports "signature valid, status unknown as of <date>", never just
"valid". Map it to Bitstring Status List if and when OCS certificates are wrapped as VCs. Keep reason codes coarse,
and never put personal data in status entries.

---

## 5. Trusted timestamps

### 5.1 OpenTimestamps (OTS)

- **How proofs work:** a client sends a SHA-256 digest to **calendar servers**. The calendars aggregate many digests
  into a Merkle tree and commit its tip in a Bitcoin transaction. The proof is a sequence of commitment operations
  (`append`, `prepend`, `sha256`, …) that leads from the digest to a Bitcoin block's Merkle root. A fresh proof ends
  in a `PendingAttestation` (a calendar URL). After "a few hours", `ots upgrade` fetches the path to the block and
  replaces it with a `BitcoinBlockHeaderAttestation(height)`. It proves the data **existed before that block's time**.
  Calendars are not trusted for validity: "at worst they can deny service, not produce false proofs". A pending
  proof does depend on its calendar until it is upgraded. (Sources: https://opentimestamps.org/,
  https://github.com/opentimestamps/opentimestamps-client, https://petertodd.org/2016/opentimestamps-announcement.)
- **`.ots` format** (python-opentimestamps `core/timestamp.py`, `op.py`, `notary.py`):
  - Header magic `\x00OpenTimestamps\x00\x00Proof\x00\xbf\x89\xe2\xe8\x84\xe8\x92\x94`, major version 1.
  - Operation tags: `0xf0` append, `0xf1` prepend, `0xf2` reverse, `0xf3` hexlify, `0x02` SHA-1, `0x03` RIPEMD-160,
    `0x08` SHA-256, `0x67` Keccak-256.
  - Attestation tags: `83dfe30d2ef90c8e` pending, `0588960d73d71901` Bitcoin.
  - The format is compact, branching and binary.
- **Calendar API:** `POST {calendar}/digest` with the raw digest, and `GET {calendar}/timestamp/{hex commitment}` to
  upgrade, with header `Accept: application/vnd.opentimestamps.v1` (python-opentimestamps `calendar.py`). It is
  simple enough to call from PHP or Node without a library.
- **Verification needs:** the Bitcoin block header (its Merkle root and time) for the attested height. The official
  client wants a local Bitcoin Core node (a pruned node is fine). Lighter verifiers trust a block explorer for the
  header.
- **Libraries:**

  | Library | Latest | Notes |
  |---|---|---|
  | Python `opentimestamps` | 0.5.0 (2026-10-27) | Maintained |
  | JS `opentimestamps` | **0.4.9 (2021-01-29)** | LGPL-3.0. Depends on `bitcore-lib` and the deprecated `request`. Browser build via gulp. Uses block explorers in browsers. Effectively unmaintained. |
  | PHP `condorcet-vote/elephstamp` | v1.6.0 (2026-10-28) | Requires **PHP ^8.5**, beyond most WordPress hosts |

- **In a browser:** feasible for *complete* proofs. A small parser plus SHA-256 and RIPEMD-160 from
  `@noble/hashes`, plus block headers fetched from explorers. A check on 2026-12-21 showed
  `blockstream.info/api` and `mempool.space/api` both send `Access-Control-Allow-Origin: *`. Cross-check at least
  two explorers, or allow the user's own node. Stamping from the browser is **unconfirmed**: the calendar answered
  `501` to a CORS preflight. Stamp server-side.

### 5.2 RFC 3161 time-stamp authorities (TSAs)

- **Token:** a CMS `SignedData` over `TSTInfo` (messageImprint, genTime, serialNumber, policy, nonce), signed by the
  TSA's X.509 key. Trust comes from the TSA's certificate chain. When the TSA key ages, the RFC recommends
  re-timestamping. A key compromise invalidates **all** tokens from that key
  (https://www.rfc-editor.org/rfc/rfc3161.html, §4).
- **Browser verification** is possible with PKI.js 4.0.1 (2026-10-27; built on WebCrypto; supports TSP) or
  `@peculiar/asn1-tsp`, given trusted TSA root certificates bundled with the verifier.
- **Requesting a token from a browser** is blocked: FreeTSA, DigiCert and Sectigo sent no CORS allow header to a
  preflight in our check. Requests must go through a server.
- **Advantages:** a fast, deterministic check with no blockchain, and qualified TSAs (EU eIDAS) exist.
- **Disadvantages:** a trusted third party, certificate expiry and revocation handling, and free TSAs with no
  service guarantee.

**Recommendation:** use **OpenTimestamps** as the primary anchor. It is free, has no trusted party, and survives the
disappearance of any calendar or of our service once a proof is upgraded.

- Stamp the SHA-256 of each signed certificate (JCS of the whole record including `proof`) and of each key-log
  entry or status-document version.
- Stamp server-side, from our service or the WordPress plugin, through the calendar HTTP API.
- Store the upgraded `.ots` bytes next to the record. They cannot go inside the signed content.
- Write a small TypeScript OTS verifier rather than adopting the stale JS library.
- Allow RFC 3161 tokens as an optional second anchor for users who need a legally recognized TSA.

---

## 6. Ed25519 implementations

### 6.1 WebCrypto in browsers

The web-features package 3.51.0 (per-key status within the `web-cryptography` feature) reports
`api.SubtleCrypto.sign.ed25519`, `verify`, `importKey`, `exportKey` and `generateKey` as **Baseline "low" (newly
available) since 2025-05-29**:

| Browser | First version with Ed25519 |
|---|---|
| Chrome / Edge | 137 |
| Firefox | 129 |
| Safari (macOS and iOS) | 17 |

"Widely available" follows 30 months later, around **2027-11-29**; this date is derived, not published. MDN's `sign()`
page documents `{ name: "Ed25519" }` and cites Web Cryptography API Level 2, which is a **W3C Working Draft dated
21 Dec 2026** (https://www.w3.org/TR/webcrypto-2/).

The editor's draft (https://w3c.github.io/webcrypto/, §25.3.2) says verification returns false for invalid or
small-order public keys and `R` values, and uses the cofactorless equation. Open Issue 423 notes "Not all
implementations perform this check". Ed25519 verification criteria differ across libraries in edge cases ("Taming
the many EdDSAs", Chalkias, Garillot and Nikolaenko, https://eprint.iacr.org/2020/1244). Honest signatures verify
everywhere. Only crafted edge cases diverge.

### 6.2 Node.js

Ed25519 in `crypto.subtle` was added in v18.4.0 and v16.17.0, and has been **stable since v23.5.0, v22.13.0 and
v20.19.3** (https://nodejs.org/api/webcrypto.html). Supported key formats: `spki`, `pkcs8`, `jwk`, `raw` and
`raw-public`. Every Node line still supported in December 2026 has it.

### 6.3 Pure-JS fallbacks

| Package | Latest | Audits | Notes |
|---|---|---|---|
| `@noble/ed25519` | 3.3.0 (2026-12-08) | Cure53 audited v1 (Feb 2022); later versions are cross-tested against the audited noble-curves | "3.7KB (gzipped)", MIT, no dependencies, about 3.9M weekly downloads. Verification is **ZIP215 by default**; `zip215: false` gives strict RFC 8032 / FIPS 186-5. |
| `@noble/curves` | 2.5.1 (2026-12-18) | Trail of Bits v2.3.0 (Aug 2026, scope "everything"); Cure53 v1.6.0 (Sep 2024, including ed25519); Kudelski v1.2.0 (2023); Trail of Bits v0.7.3 (2023) | Larger, tree-shakeable, about 53M weekly downloads. Same `zip215` option. |

Both packages say JavaScript cannot guarantee constant-time execution or reliable zeroization of secrets in memory.
That matters for *signing*, not for verifying.

### 6.4 PHP

- `sodium_crypto_sign_verify_detached(string $signature, string $message, string $public_key): bool` is available in
  PHP ≥ 7.2, where the sodium extension is bundled
  (https://www.php.net/manual/en/function.sodium-crypto-sign-verify-detached.php).
- **WordPress loads the pure-PHP `sodium_compat` polyfill when the extension is missing.** `wp-includes/compat.php`
  contains `if ( ! function_exists( 'sodium_crypto_box' ) ) { require ABSPATH . WPINC . '/sodium_compat/autoload.php'; }`.
  This has been in core since 5.2, which added Ed25519 verification of core updates
  (https://make.wordpress.org/core/2019/05/17/security-in-5-2/).
- WordPress updated the bundled `sodium_compat` to v1.24.0 in December 2025 (core changeset 61419). The polyfill is
  slow, and was historically very slow on 32-bit systems, but a few verifications per page are fine.
- The WordPress hosting handbook lists `sodium` as a "fallback/optional" extension, not a required one
  (https://make.wordpress.org/hosting/handbook/server-environment/).
- **WordPress PHP versions:**

  | | Version | Source |
  |---|---|---|
  | Minimum | **PHP 7.4** | `required_php_version = '7.4'` in trunk `version.php`; the handbook says WordPress 7.2 requires 7.4+ |
  | Recommended | 8.3+ | https://wordpress.org/about/requirements/ |
  | Recommended | 8.4+ | Hosting handbook |
  | Note | PHP 8.2 reaches end of life on 31 Dec 2026 | Hosting handbook |

- Whether libsodium's and `sodium_compat`'s verification matches strict RFC 8032 is **unconfirmed** from their
  documentation.

### 6.5 Key and signature encodings

| Form | Example or rule | Used by |
|---|---|---|
| Raw | 32-byte public key, 64-byte signature | libsodium, WebCrypto `raw`, Node |
| JWK (RFC 8037) | `{"kty":"OKP","crv":"Ed25519","x":"<base64url 32 bytes>"}`. RFC 9864 (Oct 2025) deprecates the polymorphic `EdDSA` algorithm identifier in favour of `Ed25519`. | WebCrypto and Node `importKey('jwk')`, CID `publicKeyJwk` |
| Multikey / multibase | `z` + base58btc(`0xed01` ‖ key). Always starts `z6Mk…`. vc-di-eddsa requires rejecting any other prefix. | CID `publicKeyMultibase`, did:key, did:webvh, `eddsa-jcs-2022` |
| Signature in Data Integrity | `proofValue` = `z` + base58btc(64 bytes) | `eddsa-jcs-2022` |

**Recommendation:**

- Ship one npm package with a verifier interface and two implementations: WebCrypto Ed25519 when
  `crypto.subtle.importKey('raw', key, 'Ed25519', …)` succeeds, and `@noble/ed25519` with `zip215: false`
  otherwise. Same API in Node.
- Publish keys as Multikey. Accept `publicKeyJwk` and convert.
- Reject small-order or invalid public keys when a key is published and when it is resolved.
- Publish edge-case vectors (small-order key, non-canonical `S`) and run them against WebCrypto in all three engines,
  noble, Node, libsodium and `sodium_compat`.
- On WordPress, verify with `sodium_crypto_sign_verify_detached`. Never sign on the WordPress server (§8).

---

## 7. Binding photos to the record: is C2PA worth referencing?

- C2PA Technical Specification 2.2 is dated May 2025 and 2.3 is dated 5 Jan 2026. The spec site lists **2.5** as the
  latest version; its date is **unconfirmed** (https://spec.c2pa.org/specifications/).
- Since 2.0, "Only X.509 certificates may be used for signing". **Ed25519 is allowed** ("EdDSA … Ed25519 instance
  only").
- Validators report certificates that are not on their trust lists as `signingCredential.untrusted`. The official
  C2PA Trust List and Conformance Program admit CA-issued certificates for conforming products, so an artist's
  self-managed key would show as untrusted in mainstream C2PA validators.
- C2PA uses hard bindings (hashes over the asset) and soft bindings (watermarks, fingerprints). Custom assertions use
  reverse-domain labels, so a manifest *could* carry an assertion pointing to an OCS record ID and hash.
- Many platforms strip embedded metadata. How consistently they strip C2PA manifests is **unconfirmed**.

**Recommendation:** do not depend on C2PA in v0.3. The SHA-256 image hashes already inside the signed OCS record are
the right hard binding, and they work for any file format. Optionally add a later, non-normative extension:
`imageAssets[].c2paManifest` to record an existing manifest's identifier, plus an OCS custom assertion label that
apps may embed. This is useful for photographers' and cameras' provenance, not as a basis for authenticity.

---

## 8. Threats revisited

| Threat | What defeats it | Residual risk |
|---|---|---|
| Forger clones the public registry repo and invents works | Certificates are verified against the creator's **DID**, not a key copied into the registry. A clone has a different domain and SCID, so the verifier shows a different identity. | A lookalike domain and DID. Mitigations: the verifier shows the domain, an SCID fingerprint and the "key first anchored" date (OTS). The artist's site, galleries and social profiles link to the DID. Collectors can pin a creator. |
| Domain lapse or website takeover | did:webvh: the log cannot be extended without the update keys; pre-rotation; mirrored logs | Denial of service (the log is removed), or withheld recent entries. The verifier warns when the canonical copy is unavailable or older than a mirror. |
| Lookalike verification site | Verification does not depend on any particular site. Open-source verifier, installable PWA and CLI, offline bundles. The printed QR code encodes the canonical record URL and record hash, not "trust this verifier". | User education: a green tick from an unknown site means nothing. |
| Copied genuine certificate attached to a fake object | Detailed physical description and hashed photos in the signed record; status (destroyed, superseded); a private, signed transfer chain the artist can confirm | Inherent. A signature binds a statement, not a physical object. Physical tags such as tamper-evident labels or NFC are out of scope here. |
| Stolen signing key | Revocation in the DID log. Certificates count only if OTS-anchored before the revocation time (CID §5.5.1). | Certificates that were never timestamped become doubtful. |
| Our service disappears | Self-certifying DID logs and OTS proofs mirrored in the artist's registry. Verification code is open source. | The link between SCID and artist must be re-established socially. |

---

## Recommended design for OCS v0.3

1. **Certificate record.**
   - **References:** a new `certificate` record names the `creativeWork` (and optionally the `physicalObject`) by
     UUID plus the SHA-256 of that record revision's JCS form.
   - **Content:** only public-class fields; no buyer identity (GDPR).
   - **Proof:** an embedded `DataIntegrityProof` with `cryptosuite: "eddsa-jcs-2022"`, `proofPurpose:
     "assertionMethod"`, `created` and `verificationMethod` set to the creator's DID URL. No `@context` in v0.3.
   - **Co-signers:** proof sets allow a gallery or estate to co-sign.
2. **Implement the cryptosuite in the framework-free package.** About 150 lines: `canonicalize` + SHA-256 +
   Ed25519 + base58btc, with no JSON-LD libraries. Include the W3C B.3 vector and OCS vectors (normal and edge cases)
   as a public conformance suite that PHP and other implementations can run.
3. **Signable profile** enforced by the validator:
   - ASCII keys, no duplicate keys (detected before parsing), well-formed NFC strings.
   - Safe integers or bounded decimals with no exponent forms, and no empty objects.
   - Verify over the raw parsed input minus `proof`, before Zod validation.
4. **Creator identity is a DID.** Prefer **did:webvh**: path-based, so no `/.well-known/` is needed; portable, so an
   artist can move between our hosted service and their own domain; pre-rotation enabled. Publish a did:web
   `did.json` in parallel. Keys are Multikey under `assertionMethod`. The `registry` record names the DID, and its
   `locations[]` mirror the DID log. Path-based did:web is the documented fallback.
5. **Timestamps.** OpenTimestamps-anchor every signed certificate, DID log entry and status-document version,
   server-side. Store the upgraded `.ots` next to the record. The verifier checks complete proofs against block
   headers from at least two explorers, or a user-supplied node. RFC 3161 is optional.
6. **Status.** A signed per-registry status document (revoked or superseded IDs, coarse reasons, `validUntil`),
   fetched whole from the canonical location or a mirror, and stapling allowed. Offline verification reports "status
   unknown as of …". Bitstring Status List comes only with a future VC projection.
7. **Verifiers.**
   - **Shape:** one npm package (Node and browser) behind a small `SignatureVerifier` interface. WebCrypto Ed25519
     when available, otherwise `@noble/ed25519` with `zip215: false`. It ships as a web component for the WordPress
     plugin and the standalone app.
   - **Data:** fetch directly from the canonical location with CORS; use our service only as a fallback proxy that
     logs no record IDs.
   - **Display:** show the identity (domain, SCID fingerprint, anchored dates) and the status, never a bare tick.
8. **WordPress plugin.**
   - **Routes:** serve the DID log, `did.json`, records and status through WordPress rewrite routes at non-dot paths,
     with `Access-Control-Allow-Origin: *`. Self-test the routes in Site Health.
   - **PHP:** verify with `sodium_crypto_sign_verify_detached`, which is always present through core's
     `sodium_compat`. Canonicalize with a profile-restricted PHP 7.4-compatible canonicalizer, or require PHP 8.2+.
9. **Key custody** (beyond the questions above, but it follows from the threats). Private keys never live on a
   WordPress server or on our service. The artist signs in their own browser or device. The did:webvh update key and
   a pre-rotation recovery key are kept offline.
10. **Images.** Keep the SHA-256 image hashes inside the signed record. C2PA is at most an optional, later extension.
11. **Leave the door open to VCs.** Document how an OCS certificate maps into a VC 2.0 `credentialSubject`, with
    Bitstring Status List and an OCS JSON-LD context, for a later version. It is not needed for v0.3.
