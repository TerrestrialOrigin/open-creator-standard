# Artwork field research (2026-12-19)

Condensed findings from three research passes that informed Open Creator Standard v0.2:

1. **Art-inventory and gallery software:** Artwork Archive (AA), Art Galleria (AG), ITGallery (ITG), Artlogic (AL),
   ArtCloud / Artlogic Connect (AC), WrkLst (WL), ArtBinder (AB), Arternal (AR), Collector Systems (CS), Masterpiece
   Manager (MM), Artsystems (AS), Artsy (AY), Saatchi Art (SA).
2. **Cultural-heritage standards:** Getty Object ID, CDWA / CDWA Lite, VRA Core 4, LIDO, Spectrum 5.1, Linked Art,
   schema.org `VisualArtwork`, EDTF, IPTC "Artwork or Object in the Image".
3. **Sales channels:** Square Catalog API, eBay Inventory API, Etsy Open API v3, WooCommerce REST, Meta catalog, Artsy,
   Saatchi Art.

Items marked *unverified* below could not be confirmed from public documentation.

## What almost everyone collects

| Concept | Software | Standards | Channels |
|---|---|---|---|
| Title ("Untitled" when the artist chose it) | All; the only required field in AA | Required in CDWA, CDWA Lite, LIDO | Required everywhere (eBay ≤ 80, Etsy ≤ 140, Square ≤ 512) |
| Artist link, several artists per work | All (WL, AY allow several) | Display creator + indexed creator + role (CDWA) | Artsy requires it; others use attributes |
| Creation date, often "circa" or a range | All; AA "Circa" flag and "Creation Date Override" text; AY earliest/latest years | Display string + machine earliest/latest range (CDWA, VRA, LIDO) | Etsy `when_made` era bucket (required); Artsy year or range (required) |
| Medium statement ("Oil on canvas") | All, free text | Display string, plus medium vs support vs technique split (CDWA, VRA, Linked Art) | eBay "Production Technique" + "Material"; Etsy `materials[]` |
| Height / width / depth, unit, framed dimensions | All; AA, AC, AY have separate framed sets; ITG, AB, WL allow labelled sets | Typed measurement list with extent (overall, image, sheet, frame) and qualifier (sight, approximate); H × W × D order | Package (packed) dimensions and weight are separate from artwork dimensions on eBay, Etsy, WooCommerce, Saatchi |
| Images | All; AB and SA require at least one | Photographs are step 1 of Object ID | eBay 1–24, Etsy up to 20, Meta ≥ 500 px |
| Price | All; several named prices in ITG, AB, WL, AR | — | Required on every channel |
| Status / availability | All, vocabularies differ widely (below) | — | Meta `availability` required |

## Findings that shaped the model

- **Status is several fields, not one.** AL, ITG and AR separate ownership/custody, availability and physical lifecycle
  (lost, stolen, destroyed). v0.2 splits *availability* (on the listing) from *physical state* (on the object);
  custody and holdings are a later module.
- **Price visibility is separate from price.** WL "Price display: Not shown / Price on request / Shown", AL "show price
  when available", AY `price_hidden`. v0.2 has `priceDisplay`.
- **Editions:** type (unique / limited / open), number, size and proof type (AP, PP, TP, HC, BAT); AA does not count
  proofs in the edition size; most products make each copy its own record. v0.2: each copy is its own physical object
  with an edition block.
- **Signatures and inscriptions** have a type, a position ("lower right", "verso") and a transcription (CDWA, VRA,
  Linked Art). AY enumerates signature types. v0.2: an `inscriptions` list; "signed" is the presence of a signature.
- **Attribution qualifiers** ("attributed to", "workshop of", "after") are structured in every museum standard but in
  **no** inventory product. v0.2 includes them as an optional closed list (CDWA terms) for secondary-market works.
- **Colours** are stored by no art product, but Etsy and Meta want them. v0.2 has an optional `colors` list.
- **Per-field and per-image publication control** exists (AL "exclude from presentations", AS provenance "Publish",
  ITG and WL per-image public/confidential). v0.2: record and image `visibility`, plus an allowlist projection.
- **Identifiers belong to whoever assigned them.** Museum standards record scheme + value + assigner; holders' numbers
  (inventory, stock) sit on the object/holding, work numbers (catalogue raisonné) on the work. v0.2 identifiers carry
  an assigner; seller SKUs live on the seller's listing.
- **Commission and consignment terms** (AG, AC, AR, AS, ITG), costs, insurance values, tax classes and customs fields are
  gallery business data, not artwork description. They are left to the gallery app (an extension namespace) for v0.2.
- **Personal data:** artist profiles in these products hold emails, phones, addresses, tax IDs, bank details, photo ID
  and spouse names; AR imports buyer addresses inside artwork rows; AC subscribes contacts by default. v0.2 keeps no
  contact, address, tax or bank fields; buyer identity is private-only.

## Status vocabularies seen (verbatim, abbreviated)

| Product | Values |
|---|---|
| AA | in_progress, available, reserved, donated, gifted, sold, not_for_sale, on_loan, installed, in_storage, in_transit, under_maintenance, work_destroyed, lost, stolen, deaccessioned, returned_to_owner |
| AL | Availability: Available, Consigned out, On Loan, On Loan (NFS), Gift/Donated, Not for sale, Reserved, On approval, Under offer, Sold, Returned, Destroyed, Damaged, Other |
| WL | available, not for sale, on hold, sold, destroyed, unfinished |
| AR | Available, Hold, Sold, Not for Sale, On Consignment, Reserves, To Be Approved (+ work status: damaged, lost) |
| AY | for sale, not for sale, on hold, on loan, permanent collection, sold |
| SA | For sale, Not for sale, Sold |

## Dates (EDTF, Library of Congress)

Level 0: `1985`, `1985-04`, `1985-04-12`, intervals `2004-06/2006-08`. Level 1: qualifiers at the end, `?` uncertain,
`~` approximate, `%` both; unspecified rightmost digits `198X`, `19XX`, `1985-XX`, `1985-04-XX`; open ends `1985/..`,
`../1985`; unknown ends `1985/`, `/1985`. Seasons, `Y`-prefixed years and Level 2 sets are not needed. "Circa 1985" is
`1985~`. Note that `2025/2026` means "made across that span", not "2025 or 2026" (that is Level 2).

## SKU constraints

| Channel | Max length | Characters |
|---|---|---|
| Square | not documented (forum: 80); printed labels fit about 8–14 characters | exact match when scanned; trailing spaces break it |
| eBay | 50 | "alphanumeric" (whether hyphens pass is unverified) |
| Etsy | not documented | help pages: avoid O, I, commas, slashes; 4–8 characters suggested |
| WooCommerce | about 100 (database column) | unique |
| Meta `id` | 100 | case must be consistent |

Recommended internal format: 2 uppercase letters from the Crockford alphabet (no I, L, O, U), a zero-padded serial,
and a check digit; all uppercase, no separators, never an all-digit 8/12/13/14-length string (GTIN lengths). Code 128
packs an even run of digits compactly (Set C).

## Channel requirements worth carrying in the record

- eBay and Meta require **condition**; eBay distinguishes **Original vs Licensed Reproduction** and wants authenticity
  evidence described.
- Etsy requires **who made** and an era of **when made**; Etsy's handmade rules forbid a gallery reselling other living
  artists' work (a business rule, not a data field).
- Artsy requires artist, title, year and price; it also takes framed dimensions, signature + placement, certificate of
  authenticity, provenance, exhibition history and bibliography.
- Square cannot store dimensions or weight through its API; artwork attributes go into custom attributes.

## Sources

- Artwork Archive: help.artworkarchive.com articles 13541514, 13392514, 8404214, 16651327, 2782015
- Art Galleria: help.artgalleria.com articles 4864377, 4824151, 7258523
- ITGallery: support.itgalleryapp.com articles 753, 761, 766, 763, 765, 770
- Artlogic: support.artlogic.net articles 360009934519, 360013102600
- ArtCloud: help.artlogic.net/connect/inventory-migration-template, /what-is-an-inventory-status
- WrkLst: support.wrklst.art/works/creating-new-artwork, /works/editions; github.com/wrklst/wrklst-plugin
- ArtBinder: support.artbinder.com articles 360043050972, 202336469
- Arternal: support.arternal.com articles 11868506, 4685489
- Artsystems: artsystems.zendesk.com articles 360056727572, 360057196292, 360058110371
- Artsy: api.artsy.net/api/v1/swagger_doc; partners.artsy.net/product-updates/bulk-import-launch
- CDWA: getty.edu/publications/categories-description-works-art/; VRA Core 4: loc.gov/standards/vracore/
- LIDO: lido-schema.org/schema/v1.1/; Spectrum 5.1: collectionstrust.org.uk
- Linked Art: linked.art/model/object/physical/, /production/, /rights/
- EDTF: loc.gov/standards/datetime/edtf.html; schema.org/VisualArtwork; IPTC Photo Metadata §12.1
- Square: developer.squareup.com/reference/square/objects/CatalogItem, /CatalogItemVariation
- eBay: developer.ebay.com/develop/api/sell/inventory_api.md; Etsy: etsy.com/openapi/generated/oas/3.0.0.json
- WooCommerce: developer.woocommerce.com/docs/apis/rest-api/v3/products/
- Meta: developers.facebook.com/docs/commerce-platform/catalog/fields
