# Certificate-of-authenticity practice research (2026-12-21)

Desk research (web only) for OCS v0.3: a **certificate of authenticity (COA)** record signed by the artist, and a
**verifier** (QR scan, certificate number, uploaded file) that runs in a WordPress plugin, a standalone app and a hosted
service. Users: independent artists (fairs, studios, small galleries) and consigning galleries.

Labels: **(V)** = only the vendor says so; **(I)** = independent source (press, court records, critics); *unconfirmed*
= could not be checked. Several vendor pages block automated fetching or need JavaScript; claims taken from search
snippets are marked. "Observed 2026-12-21" means checked on the day of writing. Nothing here is legal advice.

## Key findings

1. **Paper is the weak part, and everyone knows it.** Forgers copy genuine certificates and attach them to fakes
   (Banksy/Pest Control, Dismaland souvenirs, 500+ forged certificates in Italy's 2024 Cariatide case). Credibility comes
   from an identifiable, reachable issuer whose claims can be checked, not from holograms (§3).
2. **No product publishes an open certificate format, and the graveyard is large.** ascribe closed in 2018; Fine Art
   Registry and Artory's public registry no longer resolve, Codex Protocol's domain redirects to an unrelated site, and
   ARTtrust and Fairchain look dormant (observed 2026-12-21). Certificates that need the vendor's website die with it (§1).
3. **Binding to the object is unsolved.** Tags (NFC, DNA, holograms, bubble tags) are all sold as "tamper-proof" (V);
   none documents re-tagging, and a 2018 test registered the Mona Lisa on Verisart with an email address (§1).
4. **Lifecycle is where products are thinnest.** Only Tagsmart documents revoking a lost certificate when it reissues;
   transfer is mostly "email the vendor"; nobody documents estates (§1, §4).
5. **Owner identity and price stay private** in every product that thought about it (Artory, Codex, Fairchain,
   Arcual); Artwork Archive is the exception and prints the buyer on the certificate (§1).
6. **Edition disclosure has the force of law** in California and New York: edition size, proofs outside the edition,
   posthumous printing and earlier editions are warranties (§2).
7. **Good verifiers describe, they don't pronounce.** C2PA's UX guidance avoids definitive authenticity claims; Art Loss
   Register's "not on our database" certificates were misread as clean titles (§5).

## 1. Existing COA and registry products

| Product | On the certificate | Verification | Bound to object | Loss / transfer / revocation | Public vs private | Openness, status | Pricing |
|---|---|---|---|---|---|---|---|
| **Verisart** (UK/US) | Title, artist, year, type, edition ("AP 1/1 of 6"), dimensions, medium, image; "Creator authorized", "Verified Issuer" or "Unverified Record" badge ([example](https://verisart.com/works/natalie-curtis-285e21c8-c78e-46ef-9477-e36913aac13f)) | Signed record; history timestamped on Bitcoin via OpenTimestamps; optional NFT (V) ([help](https://help.verisart.com/en/articles/5050610-how-do-certificates-use-blockchain)) | Holographic QR stickers with serial + secret code, NFC packs, "tamper-evident" (V) ([blog](https://verisart.com/blog/link-the-digital-to-the-physical)) | Owner transfers to buyer's email; "Sending the PDF does not transfer ownership" (V) ([help](https://help.verisart.com/en/articles/5598363-what-can-i-do-with-my-certificate)); edits timestamped; no revocation process found | Owner shown as "Private"; public/private toggle on paid plans only | Downloadable archive checkable "without Verisart" (V), format unpublished | Free tier, then ~$30–100/month (V) |
| **Artory / The Registry** (US) | Signed "certificate of registration"; title, description, price, date, no buyer data (Christie's 2018) (I) ([TAN](https://www.theartnewspaper.com/2018/10/11/major-ebsworth-collection-sale-at-christies-marks-the-first-blockchain-recorded-auction)) | Trusted registrars (e.g. Winston Art Group) sign; chain unnamed | None found | Undocumented | Owners anonymous by design (I) | Merged into Winston Artory Group, July 2025 ([WAG](https://www.wag-art.com/who-we-are/press/merge)); registry.artory.com does not resolve (observed) | Free vetting 2019–20; now unconfirmed |
| **Tagsmart** (UK) | Secure paper certificate: artist and work details, certificate and artwork IDs, "security information (mostly inaccessible to the public)", varied "Autosign" signature, optional collector name or pseudonym (V) ([help](https://tagsmart.helpscoutdocs.com/article/51-about-certificates)) | Paper security features (~12, per vendor via [TAN 2016](https://www.theartnewspaper.com/2016/04/01/race-is-on-to-beat-art-forgery-with-dna-technology)); registrar checks provenance updates by hand; optional record on Polygon (V) | Synthetic-DNA tag with reference number; how it is tested is undocumented | Certificates can be "replaced, revoked (if lost or stolen)"; anyone may request a replacement (V) ([help](https://tagsmart.helpscoutdocs.com/article/74-certificates-of-authenticity-features)); the certificate drives transfers | Public search only "if published" | Proprietary; site now "An ArtAncestry Service" (unconfirmed change) | Per certificate/tag, unpublished |
| **Startbahn – Cert. / Startrail** (JP) | Registry record: title, creator, ownership and exhibition history, issuer, creator payment terms (I) ([Bijutsu Techo](https://bijutsutecho.com/magazine/news/headline/21573)) | ERC-721 tokens on Polygon; metadata on Startbahn servers (V) ([whitepaper](https://whitepaper.startrail.io/)) | NFC tag whose chip ID maps 1:1 to the record; no anti-clone mechanism documented | Owner transfers in Startrail PORT; tag must travel with the work; issuer can block outside-market transfers | Owner wallet address public on-chain | Tokens outlive the company, but upgrades are Startbahn-controlled; active (claims 300,000+ records, V) | B2B, unpublished |
| **Artwork Archive** (US) | Piece details pulled from the record, three hand-filled lines (artist, date, signature), **buyer details printed automatically when marked Sold** (V) ([help](https://help.artworkarchive.com/en/articles/802853-generating-a-certificate-of-authenticity)) | None beyond the wet signature | Plain printed QR labels to a private record, public page or any URL | Reprint from report history; no revocation or transfer | Artist chooses public pieces and price display (V) ([help](https://help.artworkarchive.com/en/articles/802901-what-is-a-public-profile)) | CSV/XLS export at any time (V) | ~$6–24/month subscription |
| **Artlogic** (UK) | Generates COA documents; blog lists artist, title, date, medium, dimensions, edition, issuer + signature + contact, issue date, photo, inventory no. (V) ([blog](https://artlogic.net/blog-posts/certificates-of-authenticity-what-galleries-and-artists-need-to-get-right)) | None of its own | Label presets only | "COA tracking" beta: requested / ready / sent statuses (V) ([help](https://support.artlogic.net/hc/en-gb/articles/360020507139-Certificate-of-authenticity-tracking-beta)); keep a copy of every certificate | No public verification | Export undocumented | From ~£90–156/month (V) |
| **Arteïa** (BE) | "Digital lot description": photo, artist, title, date, medium, dimensions; can embed a scan of a paper COA ([Tezos post](https://spotlight.tezos.com/leading-auction-house-millon-to-use-arteia-and-tezos-blockchain-to-authenticate-art-sales/)) | Encrypted NFC chip read in Arteïa's app; records on Tezos | Chip "self-destructs" if removed (V/partner, untested) | Undocumented; galleries can attach resale conditions | QR to public ID page; NFC scan to private "VIP room" | Proprietary app and chip | Unpublished |
| **Fine Art Registry** (US) | Registration, not attribution, per its own patent ([US6847299](https://patents.google.com/patent/US6847299)) | Breakable tag with machine-read secret code + printed number; registered users only | Adhesive tag that "mutilates" on removal | Owner nominates recipient | Owner could stay hidden | **Gone:** domain does not resolve (observed), trademark cancelled; $500k libel-case verdict vacated for misconduct, affirmed 2012 (I) ([6th Cir.](https://cases.justia.com/federal/appellate-courts/ca6/11-1175/6111421958/1.pdf)) | Paid tags, unconfirmed |
| **Codex Protocol** (US) | "Codex Record" ERC-721 on Ethereum, off-chain metadata, hash on-chain | Token history | DUST Identity diamond-dust tags announced, unconfirmed | Transfer = token transfer | Owner identity never required (I) ([TAN](https://www.theartnewspaper.com/2018/01/30/new-art-registry-will-use-blockchain-technology)) | **Defunct:** viewer repo archived 2019 ([GitHub](https://github.com/codex-protocol/deprecated.web.codex-viewer)); domain redirects to an unrelated site (observed) | Token-based, unconfirmed |
| **Arcual** (Art Basel/MCH, LUMA) | Artist- and gallery-co-signed certificate + smart contract with resale terms; dossier with condition reports and physical identifiers (I) ([TAN 2023](https://www.theartnewspaper.com/2023/06/13/blockchain-platforms-promise-resale-royalties-and-provenance-tracking-for-physical-artworks)) | Private permissioned chain; "anyone, anywhere" can verify (V), mechanism undocumented | Recorded identifiers only (hidden mark, surface abrasion) | Transfers with on-platform sale; records "immutable", no correction | Dossier private to the parties; no buyer data | Highest lock-in: private chain, no export | Up to 1.5% per sale (I) |
| **Fairchain** (US) | "Certificate of Title and Authenticity" | Ethereum (I) ([Axios](https://www.axios.com/2022/04/07/fairchain-wants-to-shake-up-the-art-market)) | NFC tags, unconfirmed | Buyer must sign a resale-royalty contract (up to 10%) to receive it | No previous owners or prices shown (I) | Site returns only "health check ok" (observed); dormant? | Unpublished |
| **ARTtrust** (HP + Prooftag, 2009) | Artist, printer model and serial, paper, longevity rating ([Big Picture](https://bigpicturemag.com/bubbletagging-certification/)) | Prooftag "BubbleTag": random bubbles + number, compared by eye online | Three matching tags: on print, buyer's certificate, artist's copy | Undocumented | Public record shows two of three tags | HP printers only; site failed TLS (observed) | ~€21 per tag set |
| **ascribe** (DE, 2014–18) | Digital certificate from an uploaded file/photo ([CoinDesk](https://www.coindesk.com/markets/2015/07/02/how-ascribe-uses-bitcoin-tech-to-help-underserved-artists)) | SPOOL protocol on Bitcoin, signed by ascribe's wallet ([GitHub](https://github.com/ascribe/spool/)) | Image hash only | Transfer, consign, loan on-chain; no revocation | Public | **Closed 2018**; records survive on-chain but "aren't trivially usable anymore" ([reverse-engineering project](https://ascribed.github.io/reverse)) | Free for artists |
| **Pest Control** (Banksy) | Certificate carrying half a torn "Di-Faced Tenner" with a handwritten number; Pest Control keeps the other half ([Scholarly Kitchen](https://scholarlykitchen.sspnet.org/2019/04/05/art-authentication-banksys-chirograph-system)) | Ask Pest Control to match the halves | The certificate, not the work | Issued only after Pest Control's own vetting ([terms](https://pestcontroloffice.com/terms.asp)) | Nothing public; the secret half never leaves the office | Single issuer | Fee, unconfirmed |
| **Hahnemühle My Art Registry** | Numbered hologram on the certificate ([site](https://myartregistry.com/)) | Public lookup by certificate number | Hologram on the certificate, not the print | Undocumented | Public registry | Proprietary | Unconfirmed |
| **TRUE Original** | QR-based certificate, free public check with no account; Ethereum/Polygon (V) | QR → public page | Undocumented | **Transfer issues a new certificate; old links redirect** (V) ([insights](https://www.trueoriginal.com/insights/transfer-certificate-of-authenticity)) | Unconfirmed | Proprietary | Unconfirmed |

**Lookup services, not issuers.** The **Art Loss Register** issues "not on our database" search certificates (£85 per
search; 700k+ items; no public lookup) and was criticised for clean certificates on works later shown to be stolen or
claimed; its reply: "Certificates were issued because the pictures were not on our database" (I)
([artnet](https://news.artnet.com/art-world/art-loss-register-embroiled-least-three-international-art-disputes-305134);
[FAQ](https://www.artloss.com/faqs/)). **Interpol ID-Art** is a free, login-free photo/text search of ~57k
police-reported objects; a no-match is not clearance ([Interpol](https://www.interpol.int/en/Crimes/Cultural-heritage-crime/ID-Art-mobile-app)).

**Lessons from the products**

- **Certificates must outlive the registry.** Artory, Codex, FAR and ascribe show what happens to "look it up on our
  site" designs. ascribe's on-chain data survived but its off-chain metadata and reader software did not.
- **Show whether the issuer is verified.** Terence Eden registered himself as creator of the Mona Lisa on Verisart in
  2018 with only an email address; "There's no way to permanently attach a digital certificate to a physical work of
  art" (I) ([blog](https://shkspr.mobi/blog/2018/06/how-i-became-leonardo-da-vinci-on-the-blockchain)). Verisart now
  labels unverified records rather than blocking them.
- **A copy is not ownership.** Verisart (PDF ≠ ownership) and Tagsmart (the physical certificate drives transfers)
  separate holding a copy from controlling the record.
- **Revoke and reissue, never edit.** Tagsmart (revoke lost certificates) and TRUE Original (new certificate on
  transfer, old links redirect) are the only documented lifecycles.
- **A tag is evidence, not proof.** No vendor documents removal, cloning or re-tagging; chip-ID-only NFC tags can be
  cloned in principle (our analysis, not a vendor statement).
- **Open precedents exist outside the art world:** W3C Verifiable Credentials 2.0 and Data Integrity EdDSA
  (Recommendations, 2025-05-15; [VC 2.0](https://www.w3.org/TR/vc-data-model-2.0/),
  [eddsa](https://www.w3.org/TR/vc-di-eddsa/)), Bitstring Status List for revocation, Blockcerts for education
  certificates, C2PA for media provenance.

## 2. What a certificate should contain

**There is no standard.** No universal format, issuing body or level of authority exists
([Avant Arte glossary](https://avantarte.com/glossary/certificate-of-authenticity);
[Artlogic, 2026-08-27](https://artlogic.net/blog-posts/certificates-of-authenticity-what-galleries-and-artists-need-to-get-right)).
The guidance below is a consensus of dealer, vendor, legal and printmaking sources. IFAR, the usual reference, stopped
accepting authentication work on 2024-10-01 and wound down in 2025 ([IFAR](https://ifar.org/authentication.php);
[Artforum](https://www.artforum.com/news/art-authenticator-ifar-to-cease-operation-560581/)); I found no IFAR checklist
for artist-issued certificates.

### Fields the sources agree on

| Field | Sources |
|---|---|
| Artist name | All |
| Title (as used in exhibitions and listings) | All |
| Date of creation (year; ranges acceptable for older work) | All; CA Civ. Code §1744(a)(9) for multiples |
| Medium / materials | All |
| Dimensions (state whether framed; image vs sheet for paper) | All; [Masterworks Fine Art](https://news.masterworksfineart.com/2017/06/27/certificates-of-authenticity) |
| Image of the work | Artlogic, [AGI Fine Art](https://agifineart.com/advice/prepare-certificate-authenticity), [Bamberger](https://artbusiness.com/certaut.html) |
| Edition number and size, proofs | All for editions |
| Issuer name, signature, issue date, contact details | Artlogic, Bamberger, [Artwork Archive help](https://help.artworkarchive.com/en/articles/802853-how-to-generate-a-certificate-of-authenticity) (the date is the signing date, not the creation date) |
| Issuer's role/qualification, verifiable | Bamberger |
| Unique certificate or inventory number | Artlogic (optional), AGI (optional serial + QR) |
| Statement of authenticity | AGI, Bamberger |

Common optional content: provenance, exhibition and publication history, catalogue raisonné number, condition notes,
installation/care instructions, related certificates (for example a foundry certificate for a cast), copyright /
reproduction-rights notice (AGI; Artwork Archive's sample). **No guide lists price.** One certificate should describe
**one** work only (Bamberger).

### Who may issue, and how it is shown

- **The artist** is the primary-market default; for insurers a work bought directly from a living artist's studio
  raises few questions (Hiscox's Robert Read, paraphrased, in
  [Insurance Business, 2026-10-19](https://www.insurancebusinessmag.com/uk/news/breaking-news/fine-art-fakes-pass-on-paperwork-and-standard-cover-leaves-the-authenticity-risk-with-the-owner-594048.aspx)).
- **A gallery** for represented or consigned work, worded "issued by [Gallery] on behalf of [Artist]" (Artlogic).
- **A publisher** for prints and multiples (Bamberger); CAA guidelines expect publisher **and** artist to sign and keep the
  documentation ([CAA printmaker guidelines](https://collegeart.org/standards-and-guidelines/guidelines/print-maker)).
- **An estate or foundation** after death; several foundations have stopped authenticating (§4).
- **An established dealer or recognised expert** on the artist, for secondary-market work (Bamberger). Appraisers
  value; they do not attribute (Artlogic).

The certificate must therefore say **who** issued it **in what capacity** (artist / gallery on behalf of artist /
publisher / estate / expert), and that identity must be checkable.

### Editions

- **Proof types:** AP (artist's proof), PP (printer's proof), HC (hors commerce), BAT (bon à tirer), TP (trial proof);
  trial proofs and state proofs are not part of the edition
  ([Wikipedia: Edition](https://en.wikipedia.org/wiki/Edition_(printmaking));
  [PCA 1961 text via Lasansky](https://www.lasanskyart.com/process)).
- **CAA documentation list** (the most complete checklist found): title, date of publication, paper and image size, paper
  manufacturer and type, edition size, number and type of proofs and how they are numbered, printing process, ink, for
  digital prints the printer model and colour profile, signature location or "unsigned", whether the edition is
  posthumous, design and location of any **blind stamp / chop** identifying publisher, printer or artist, and evidence
  that the matrix was cancelled (cancellation proof). "Re-editioning a limited edition print project is unethical."
  ([CAA](https://collegeart.org/standards-and-guidelines/guidelines/print-maker))
- **Chop marks** are uninked embossed marks of the workshop/publisher/artist; not every publisher uses them
  ([MyArtBroker](https://myartbroker.com/collecting/articles/guide-to-authenticating-prints-editions)).
- **California Civil Code §1744(a)** (multiples ≥ $100): artist name; whether hand-signed and, if not, the source of the
  name (plate signature, stamp); medium/process; whether it reproduces a work in another medium, and if unsigned whether
  the artist authorised it in writing; whether the artist was dead when the master was made, or the multiple was made
  posthumously; prior editions from the same master and their total size; year; for limited editions the maximum signed
  and unsigned impressions, the proofs outside the edition and the total; whether the master was destroyed or cancelled.
  A stated edition size is an **express warranty** that no more multiples of that image, including proofs, exist in any
  limited edition ([§1744](https://california.public.law/codes/civil_code_section_1744);
  [§1742](https://california.public.law/codes/civil_code_section_1742)). The printer's name is **not** required.
- **New York ACAL Article 15** has a similar disclosure regime for multiples, edition size as express warranty, and
  treble damages; dealers keep a duplicate of the instrument for 10 years (§14.06)
  ([§15.01](https://nysenate.gov/legislation/laws/ACA/15.01), [§15.03](https://nysenate.gov/legislation/laws/ACA/15.03)).

### Statement wording

Typical: "I certify that I am the creator of this artwork and that this piece is an authentic, original work" (AGI);
"This certifies that [title] is an original work by [artist], produced in [medium], and is number [X] of [Y] in this
edition" (third-party sample quoted in Artwork Archive search results; unconfirmed origin). Bamberger treats hedged
wording ("in our considered opinion", "we believe") as a red flag that the work is only attributed. New York gives the
wording legal meaning when an art merchant sells to a non-merchant: an unqualified name means the work **is** by that
artist; "attributed to" means of the period but uncertain; "school of" means by a pupil or follower; general disclaimers
do not cancel the warranty ([ACAL §13.01](https://www.nysenate.gov/legislation/laws/ACA/13.01)). France's décret Marcus
(n° 81-255, 1981) fixes similar formulas for catalogues and invoices: the artist's name alone guarantees authorship;
"school of", "after", "in the style of" give no guarantee
([Maurice Auction guide](https://mauriceauction.com/en/practical-guide-live-marcus-decree); exact article wording
unconfirmed).

### Certificate versus catalogue raisonné

A catalogue raisonné is a scholarly compendium of all known works, produced by the artist or appointed experts; inclusion
carries much more market weight than a certificate, and auction houses often decline works that are not in it, but
neither is a guarantee ([Wikipedia](https://en.wikipedia.org/wiki/Catalogue_raisonn%C3%A9);
[WPI](https://wpi.art/?p=24836)). Courts in France and the UK have occasionally forced inclusion (same sources;
unconfirmed details). An artist's OCS registry is a living, artist-compiled catalogue; the certificate should **point
to** the registry entry rather than duplicate it. Lessons from catalogues: illustrate every entry (Beltracchi forged
"lost" works listed without images), list destroyed and rejected works, and do not publish reasons for rejection
(Georgina Adam, [The Art Newspaper, 2019](https://www.theartnewspaper.com/2019/12/19/why-the-catalogue-raisonne-is-the-forgers-bible)).

### Legal differences (not legal advice)

- **US:** no general certificate requirement, but CA and NY multiples laws (above); NY §13.01 makes a merchant's
  certificate an express warranty. Under VARA (1990) an artist may disclaim authorship of a work that was distorted or
  modified; Cady Noland used it to make Sotheby's withdraw a damaged, restored *Cowboys Milking* (2011); courts decided
  the follow-on suits on contract grounds without ruling on VARA
  ([Hyperallergic](https://hyperallergic.com/97416/marc-jancou-cady-noland-and-the-case-of-an-authorless-artwork/)).
  An artist can also be sued to *accept* a work: Peter Doig won *Fletcher v. Doig* (N.D. Ill. 2016), and $2.5m
  sanctions were upheld in 2025 ([The Art Newspaper](https://theartnewspaper.com/2016/08/23/chicago-judge-rules-peter-doig-absolutely-did-not-paint-disputed-work);
  [2025](https://www.theartnewspaper.com/2025/08/06/us-court-upholds-25m-sanctions-ruling-in-favour-of-peter-doig)).
- **UK:** no single art statute and no certificate requirement found; remedies run through the Misrepresentation Act
  1967, the Sale of Goods Act 1979 (generally six years) and negligence; moral rights include an integrity right and a
  false-attribution right lasting 20 years after death; nobody can be compelled to issue a favourable opinion
  ([Chambers UK guide 2026](https://chambers.com/practice-guides/guides/art-cultural-property-law-2026/uk/law-and-practice)).
  Art market participants (≥ €10,000) must register with HMRC and do customer due diligence; **artists selling their own
  work are excluded** ([GOV.UK](https://www.gov.uk/guidance/money-laundering-supervision-for-art-market-participants)).
- **EU:** artist's resale right with a three-year right to obtain information from art market professionals (Directive
  2001/84/EC Art. 9, [EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32001L0084)); AMLD5 customer
  due diligence for art traders at €10,000 ([The Art Newspaper, 2018](https://www.theartnewspaper.com/2018/04/30/european-union-tightens-anti-money-laundering-rules-in-the-art-market));
  France's décret Marcus wording; GDPR (§4).

## 3. Forgery and misuse

### How certificates are abused

- **Genuine-looking certificate, fake work.** Pest Control's certificates (one half of a torn "Di-Faced Tenner" with a
  handwritten number; Pest Control keeps the other half) are themselves copied, so buyers must confirm with Pest Control
  ([Scholarly Kitchen](https://scholarlykitchen.sspnet.org/2019/04/05/art-authentication-banksys-chirograph-system);
  [MyArtBroker](https://www.myartbroker.com/artist-banksy/articles/fake-banksys-why-the-market-is-so-exposed)).
  A De Tijd-led investigation with OCCRP (published 2026-12-16) flagged 983 suspected fakes among 1,061 "Banksy"
  offers in 25 countries, many sold as Dismaland souvenirs, for which Pest Control says no certificates were
  issued; one listing cited a "Pest Control Office" certificate whose link redirected to Walmart
  ([OCCRP](https://www.occrp.org/en/feature/cardboard-copies-and-phony-certificates-inside-the-lucrative-world-of-banksy-knockoffs);
  [Art in Context](https://artincontext.org/banksy-fakes-investigation-amsterdam-dismaland/)). Italy's Operation
  Cariatide (2024) seized ~1,000 fakes and **more than 500 forged certificates and stamps**, some allegedly issued by
  complicit auction houses ([The Art Newspaper](https://www.theartnewspaper.com/2024/11/12/fake-banksy-haul-seized-by-italian-police)).
- **Paperwork is the easy part.** Forger David Henty: aged gallery labels and cooperative auction stamps are easier than
  the painting; buyers study the back of the canvas; AI can now fake supporting photos
  ([Insurance Business, 2026](https://www.insurancebusinessmag.com/uk/news/breaking-news/fine-art-fakes-pass-on-paperwork-and-standard-cover-leaves-the-authenticity-risk-with-the-owner-594048.aspx)).
  Eric Spoutz forged only the provenance paperwork and got 41 months
  ([FBI](https://www.fbi.gov/news/stories/forging-papers-to-sell-fake-art)); Peter Max, Chagall and Hirst-print fraud
  cases all shipped forged certificates, one with an "insurance value" printed on it
  ([artnet](https://news.artnet.com/art-world/man-forged-peter-max-paintings-federal-prison-2472980);
  [DoJ CT](https://www.justice.gov/usao-ct/pr/madison-gallery-owner-sentenced-57-months-prison-selling-fraudulent-artwork);
  [The Art Newspaper](https://www.theartnewspaper.com/2017/06/20/three-men-charged-with-selling-fake-damien-hirst-prints-online-for-dollar400000)).
- **Self-appointed experts.** "Anyone can write a COA whether they're qualified to or not" (Bamberger). Daniel Bouaziz
  posed as an expert and wrote certificates for cheap prints ([artnet](https://news.artnet.com/art-world-archives/dealer-daniel-bouaziz-sentenced-prison-art-fraud-2312118)).
  A claims adjuster's case: an unverified-source certificate valued an unnumbered linocut with no edition stated
  ([PropertyCasualty360](https://www.propertycasualty360.com/amp/2011/08/02/contents-claims-solved-the-case-of-the-fake-print?page=2)).
- **Impersonated or compromised artist channels.** Scammers clone artist sites and profiles and reuse real photos
  ([Hyperallergic](https://hyperallergic.com/764867/the-fake-art-industry-is-booming-online/);
  [NewsChannel 5](https://www.newschannel5.com/news/newschannel-5-investigates/tempted-to-buy-art-you-see-on-social-media-watch-out-scammers-are-hijacking-photos-of-real-art-to-sell-fakes)).
  In 2021 a page on banksy.co.uk itself linked to a fake Banksy NFT that sold for ~$336k (refunded); hack or inside job
  was never established ([The Art Newspaper](https://www.theartnewspaper.com/2021/08/31/were-banksy-and-pranksy-both-pranked-in-dollar330000-nft-sale)).
  **An artist's own website is not a trust anchor on its own.**
- **Fake verification pages.** A static QR code can be photographed and reprinted, and fraudsters can point a QR code at
  a lookalike "verification" site; ISO 12931 holds that serialised codes alone are not authentication
  ([AlpVision](https://alpvision.com/can-qr-codes-be-counterfeited); [Scantrust, vendor](https://scantrust.com/secure-qr-code-anti-counterfeiting-solutions)).
- **The real issuer misleads.** The Guardian found Damien Hirst formaldehyde works dated to the 1990s were made in 2017
  (his company: the date is the "conception date"), and ~1,000 *Currency* paintings "made in 2016" were painted in
  2018–19 ([The Art Newspaper](https://www.theartnewspaper.com/2024/03/23/discrepancy-dates-damien-hirst-formaldehyde-works-revealed-guardian-investigation);
  [2024-05](https://www.theartnewspaper.com/2024/05/23/damien-hirst-backdated-at-least-1000-paintings-from-his-nft-project-investigation-reveals)).
  A signature proves who said it, not that it is true.

### What makes a certificate credible

1. **An identifiable, qualified issuer who can still be reached** (Bamberger; Artlogic). Underwriters check *who*
   produced the valuation or attribution and accept trusted sources; standard fine-art policies do **not** cover a work
   proving fake (Insurance Business, 2026).
2. **Issued at the point of origin**, i.e. by the artist at sale, and recorded by the issuer so a copy can be confirmed
   later (Artlogic: keep a copy of every certificate linked to the sale record; NY §14.06: 10 years).
3. **Specific, checkable claims** about one object (dimensions, edition number, image, marks), not hedged opinion.
4. **Corroboration**: receipts, provenance, exhibition history, catalogue/registry entry, physical examination. Security
   printing, holograms and serials "cannot compensate for weak documentation or an unreliable issuer" (Artlogic).
5. **Independence**: documentation from a trusted, independent source carries more weight (Hiscox, Insurance Business).

## 4. Lifecycle

### Lost certificates

The art world is reluctant to reissue: a replacement risks two "authorised" papers if the original resurfaces
(advisor commentary on
[Advisorpedia](https://www.advisorpedia.com/viewpoints/the-certificate-of-authenticity-conceptual-art), seen only as a
search snippet; unconfirmed). For conceptual art the certificate *is* the work: a collector sued Rhona Hoffman Gallery
for losing the certificate of Sol LeWitt's Wall Drawing #448, claiming it cannot be replaced and the work cannot be sold
without it (filed c. 2012, inferred; outcome unconfirmed) ([Courthouse News](https://www.courthousenews.com/?p=278237)); insurers launched cover for lost
conceptual-art certificates ([The Art Newspaper, 2015](https://www.theartnewspaper.com/2015/05/01/insurance-scheme-for-conceptual-art-launches)).
A signed digital record changes this: the issuer can **revoke the lost certificate's number and issue a new one that
names the one it replaces**, so a resurfacing paper verifies as "replaced", not valid.

### Revocation and status change

Real reasons seen: the artist disowns a damaged or altered work (Noland, VARA); the attribution was wrong or the work is
fake (Doig shows the reverse pressure); the work was destroyed or written off — insurers declare irreparable works a total
loss, "no longer art", and take them off the market
([Atlas Obscura on the Salvage Art Institute](https://www.atlasobscura.com/articles/salvage-art-institute-damaged-art-insurance-total-loss));
the certificate was issued in error; the work was stolen. W3C's Bitstring Status List distinguishes **revocation**
(irreversible) from **suspension** (reversible), and warns that per-certificate status URLs let the issuer see who checks
when ([W3C Rec., 2025-05-15](https://www.w3.org/TR/vc-bitstring-status-list/)). Blockcerts checks an issuer revocation
list with an optional reason ([cert-verifier-js](https://cdn.jsdelivr.net/npm/@blockcerts/cert-verifier-js@6.35.2/docs/verification-process.md)).

### Resale

The certificate travels with the work (Artlogic); ownership is evidenced by invoices and provenance, not by holding the
paper. EU/UK resale-right claims give the artist a right to information on resales for three years (Directive
2001/84/EC). Possession of a certificate (or its QR) must never be presented as proof of ownership.

### Owner registries and privacy

Seller and buyer identities are kept confidential by auction houses, and GDPR has made provenance research harder; data
protection applies only to individuals and sets no time limit
([The Art Newspaper, 2024-12-06](https://www.theartnewspaper.com/2024/12/06/privacy-rules-spelling-trouble-art-market)).
France's provenance vademecum recommends asking consent before publishing donors' and sellers' names (snippet only;
[culture.gouv.fr](https://www.culture.gouv.fr/ar/mc/content/download/385298/file/VM_Provenance_Annexe_6_DonneesPersonnelles.pdf?version=2)).
The EDPB's blockchain guidelines (02/2025, v2.0 adopted 2026-07-07) require data minimisation and effective erasure and
rectification, which immutable ledgers make hard ([EDPB](https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_202502_blockchain_v2_en.pdf)).
Owner names therefore belong in private transfer records, never in the signed public certificate.

### Estates

Authentication bodies close under litigation: the Warhol board (1995–2012) after ≥ $10m in legal costs
([Wikipedia](https://en.wikipedia.org/wiki/Andy_Warhol_Art_Authentication_Board); [Artforum](https://www.artforum.com/news/warhol-authentication-board-to-shut-down-198684/));
Haring and Basquiat committees in 2012 ([Antiques Trade Gazette](https://www.antiquestradegazette.com/news/2012/haring-and-basquiat-foundations-will-no-longer-authenticate-works/));
Lichtenstein moved to a catalogue raisonné ([Art Law Center](https://itsartlaw.org/art-law/authentication-committees-disband-warhol-2011-basquiat-2012-whos-next/)).
Certificates must stay verifiable after the issuer stops answering, and the standard needs a way for an estate to take
over issuing (and to mark posthumous editions, which CA §1744(a)(6)–(7) and CAA require).

## 5. Verification UX

- **Certificate check ≠ object check.** C2PA's UX guidance: don't assert authenticity; give people facts to judge; show
  "Signed by [name]" in plain language; if the signer can't be identified show "The identity of the signer can't be
  verified"; show validation errors at every level; beware the "implied truth effect"; every indicator needs a text
  alternative ([C2PA UX 2.2](https://spec.c2pa.org/specifications/specifications/2.2/ux/UX_Recommendations.html)).
- **"Not found" ≠ fake, "no match" ≠ clean.** Interpol's ID-Art covers a narrow slice of stolen art
  ([Interpol](https://www.interpol.int/en/Crimes/Cultural-heritage-crime/ID-Art-mobile-app);
  [Smithsonian/Hyperallergic](https://www.smithsonianmag.com/smart-news/interpol-launches-app-help-people-report-stolen-art-180977700/)).
- **Input methods.** QR is universal but copyable; certificate number typed by hand (needs a check digit and rate
  limiting); NFC NDEF tags simply open a URL on standard phones, and NXP NTAG 424 DNA "SUN" adds a per-tap MAC and
  counter that a server can check, which defeats simple cloning ([NXP AN12196](https://www.nxp.jp/docs/en/application-note/AN12196.pdf));
  Web NFC is experimental and Chromium-on-Android only ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_NFC_API));
  file upload allows offline signature checks.
- **Duplicates.** The same serial scanned many times or in many places is a signal of copies (Scantrust, vendor claim).
- **Public versus private in practice.** Verisart shows the owner as "Private"; Arteïa's QR opens a public ID page while
  the NFC scan opens a private room; Tagsmart keeps "security information (mostly inaccessible to the public)"; Pest
  Control never publishes its half of the note; Artory, Codex, Fairchain and Arcual keep owners and prices off the
  public record (§1). The common pattern: public sees *what the work is and who vouches for it*; the holder sees
  *evidence that this object is that work*; nobody public sees *who owns it or what they paid*.
- **The verifier can itself be the attack.** A compromised artist site (banksy.co.uk, §3) or a lookalike verifier
  reached by a forged QR code can show any answer. A verifier embedded in the artist's own WordPress site must check
  signatures against keys it can corroborate elsewhere, and must never hold the signing key.

## Pitfalls

1. **Treating a valid signature as proof the object is genuine.** A certificate proves who said what, when; copies of
   real certificates travel with fakes (Pest Control, Dismaland, Cariatide).
2. **A serial or static QR with nothing binding it to the object.** Copyable onto any fake (ISO 12931 via AlpVision;
   Artwork Archive labels are plain stickers).
3. **Trusting the domain in the QR code.** Forgers point codes at lookalike "verification" pages.
4. **Using the artist's website as the only trust anchor,** or keeping the signing key on it (banksy.co.uk 2021).
5. **Owner identity, price or "insurance value" on the certificate.** Artwork Archive prints the buyer; a Chagall fraud
   printed an insurance value to anchor the price.
6. **Reissuing without voiding the original,** leaving two valid papers.
7. **No revocation path, or revocation by deletion** so a revoked certificate looks merely "not found".
8. **Lock-in and vendor death.** ascribe (2018) and Fine Art Registry are gone and ARTtrust may be; ascribe's on-chain
   records survived but nobody can easily read them. No product found publishes an open certificate format.
9. **"Tamper-proof" tags with no re-tagging or replacement process** (every tag vendor; none documents re-tagging).
10. **Personal data written to an immutable ledger** (EDPB 02/2025).
11. **Overclaiming wording:** "authentic", "guaranteed", big green ticks; or reading "not on our database" as clean
    (Art Loss Register disputes).
12. **One ambiguous date.** Conception versus fabrication date (Hirst).
13. **Hedged or ambiguous attestations** ("we believe") and general disclaimers (ignored under NY §13.01).
14. **Incomplete edition disclosure:** proofs outside the edition, posthumous printing, earlier editions from the same
    matrix (CA §1744; NY Art. 15 make edition size a warranty).
15. **Registry entries without images, or published reasons for rejection** (forgers' bible).
16. **Equating possession of the paper or QR with ownership** (Verisart: "Sending the PDF does not transfer ownership").
17. **The issuer disappears** (authentication boards closed under litigation; IFAR closed) and nothing can be checked.
18. **Guessable sequential numbers** that let anyone enumerate a registry through the verifier.

## Recommendations for OCS v0.3

### Certificate record (`recordType: "certificate"`)

The certificate is a **signed snapshot**: what the issuer attested about one physical object on one date. Status
(revoked, replaced, suspended) changes later, so it lives in separate signed status records, never inside the signed
certificate.

| Field | Req. | Notes |
|---|---|---|
| `id` (envelope UUID) | **R** | Machine identity. |
| `certificateNumber` | **R** | Short, human-typable, non-sequential, with a check character; unique per registry. Printed with the verifier address. |
| `registryId`, `physicalObjectId` | **R** | One certificate covers exactly one physical object (one original, or one edition copy). |
| `issuer` { `creatorId` or name, `role` } | **R** | `role` closed list: `artist`, `artistStudio`, `galleryOnBehalfOfArtist`, `publisher`, `estate`, `foundation`, `expert`. |
| `issuedAt` | **R** | Signing date, distinct from the work's dates. |
| `attestation` | **R** | Closed list, e.g. `createdByIssuer` ("I made this work"), `authorisedEditionCopy`, `issuedOnBehalfOfCreator`, `expertAttribution` (+ CDWA qualifier such as `attributedTo`). Free-text `statement` optional; hedged wording only through the qualifier. |
| `work` snapshot: `creatorName`, `title` | **R** | Copied, not referenced, so the certificate still verifies offline and cannot change when the registry is edited. |
| `work.dateDisplay` (+ EDTF), `medium`, `dimensions` | O, *strongly recommended* | Universal in the guidance; optional only so legacy and expert certificates can omit unknowns. Separate `conceivedDate` and `madeDate` when they differ. |
| `edition` { `number`, `size`, `proofType`, `proofCount`, `isPosthumous`, `priorEditions`, `matrixCancelled`, `printer`, `publisher`, `workshop`, `blindStamp` {description, position} } | Conditional | `number` and `size` (or `proofType`) required when the object is an edition copy; the rest optional, mirroring CA §1744 and CAA. |
| `images[]` { url, `sha256`, role (`front`, `verso`, `signature`, `detail`) } | O | Digest is signed so a swapped photo fails. Detail/verso photos default to private. |
| `binding[]` { `method` (`nfcTag`, `qrLabel`, `hologramLabel`, `dnaTag`, `other`), `tagId`, `placement`, `appliedAt` } | O | Records what physically links certificate and object; supports re-tagging by adding a new entry in a reissued certificate. |
| `replaces` (certificate id/number) | Conditional | Required on a reissue; the replaced certificate gets a `replaced` status. |
| `authority` (signed delegation from the artist or proof of estate succession) | Conditional | Required when `role` is not `artist`; verifier shows "issued by X on behalf of Y". |
| `catalogueReferences[]` | O | Registry entry, catalogue raisonné number. |
| `verificationUrl` | O | What the QR encodes; verifiers must not trust it. |
| `proof` | **R** | Ed25519 over JCS-canonical JSON; align with W3C Data Integrity `eddsa-jcs-2022` / VC 2.0 so generic tools can verify. |

**Forbidden in a certificate:** owner or buyer identity, price, insurance value, owner location, any contact data other
than the issuer's public contact. These stay in private transfer and listing records.

**Status record** (`recordType: "certificateStatus"`, signed by the issuer, append-only): `certificateId`, `status`
(`revoked` – irreversible; `replaced` + `replacedBy`; `suspended` – reversible, e.g. disputed; `active` to lift a
suspension), `reasonCode` (`issuedInError`, `disownedByCreator`, `notAuthentic`, `destroyed`, `writtenOff`, `lost`,
`other`), `effectiveAt`, optional public note. Object alerts (reported stolen) stay on the physical object's state and
are shown as a separate warning.

**Keys:** issuer public keys with validity windows live in the creator/registry record **and** at a location the artist
controls (`/.well-known/` file or `did:web`), cross-checked by verifiers; documented rotation and compromise revocation;
an artist can name a successor (estate) key; private keys never sit on the WordPress server.

### Verifier behaviours

1. **Inputs:** QR (URL carrying the certificate number), typed number (check character; tolerant of spaces/case),
   uploaded signed JSON (or a PDF carrying it), NFC tags that simply open the URL. No dependency on Web NFC. Optional
   NTAG 424 DNA SUN check when a tag provides it.
2. **Order of checks:** schema → signature → key belongs to the named issuer and was valid at `issuedAt` → delegation
   (if not the artist) → current status. Offline checks must work with no hosted service.
3. **Result states and wording** (never "authentic", "genuine", "guaranteed"; colour never the only signal):
   - *Current*: "Certificate [no.] was issued by [name] ([role]) on [date] and has not been revoked. It describes the
     work below. Compare the work you have with this description and photo; a certificate cannot prove that an object
     is the one it describes."
   - *Revoked*: "The issuer revoked this certificate on [date]. Reason: [category]." 
   - *Replaced*: "This certificate was replaced on [date]. Only the newer certificate is current. Ask the issuer which
     certificate belongs with your work."
   - *Suspended*: "The issuer has put this certificate under review since [date]."
   - *Not found*: "No certificate with this number exists in [registry]. Check the number. This does not by itself mean
     the work is not genuine."
   - *Altered / bad signature*: "This certificate was changed after signing, or was not signed by [name]."
   - *Unknown signer*: "This certificate is signed, but the signing key is not linked to a known creator."
   - *Status unavailable*: "The signature is valid, but the current status could not be checked ([time])." Never fall
     back to "current".
4. **Show who answers.** Display the verifier's own domain and the issuer's registry; print the plain verifier address
   and number on the certificate so buyers can type rather than scan; the embedded WordPress verifier labels
   certificates from other issuers as such.
5. **Public versus holder view.** Public: work snapshot, small image, edition number, issuer and role, issue date,
   status and status date. Holder (claim code or account): detail photos, binding details, transfer history, the
   downloadable signed file. Owner identity, price and location are never public.
6. **Privacy and abuse:** no third-party analytics on lookups; rate limiting and non-sequential numbers against
   enumeration; aggregate scan counts only; alert the issuer (not the public) when one certificate appears with
   several different tag IDs.
7. **Same engine, same words** in the WordPress plugin, the standalone app and the hosted service, from one
   verification library and one message catalogue (translatable).
8. **Survivability:** the open spec, public keys and status lists must let a third party verify certificates if every
   OCS service disappears; status lists use bundled lists (Bitstring-style) so a check does not reveal which
   certificate was looked up.
