# Trevor Robey, INC. — Brand System

**Last updated:** 2026-12-17, from the live CSS at main `9bf82d7e`
**Live site:** https://trevorobeyinc.com
**Source of truth:** the live CSS of the three pages below. The Claude Design System "Trevor Robey, INC." (https://claude.ai/artifact/LLG47A6uXFB7txkpWJ9F2o, private to the operator) carries it as tokens, type styles and components, and replaces the Figma file of April 2026, which is kept as history (`figma-reference.md`).
**Cloudflare Worker:** `shy-grass-fccd` (account `f3b10bacc7e94c72e445b078433aa1d4`)
**Source HTML:** `workspace/collateral/landing-page/` in the engine folder: `index.html`, `intake.html` and `founder.html`

## Brand voice

Technical · citation-dense · zero marketing hyperbole. Lead with what a reader can check (identifiers, counts, dates and the registry that confirmed them), and with verifiability, not AI. The rules for copy are in the Design System's README and the `trinc-business:brand-check` skill.

Audience: senior pharma CI directors, biotech-fund quants, target-discovery scientists, boutique consultancies. They live in Bloomberg / Reuters / Eikon / Cortellis terminals — the brand mirrors that visual language.

## Color tokens

CSS custom properties, live at `:root` in `index.html` and `intake.html` (only `intake.html` declares `--color-error`). `founder.html` declares the same colours under short names (below). The Design System's `tokens.json` carries the same values, with each one's use and its measured contrast.

| Token | Hex | Role |
|---|---|---|
| `--color-bg-base` | `#0a0a0f` | Page background, and the fill of inputs |
| `--color-surface-raised` | `#12121a` | Cards, tiles and panels, always outlined in `--color-border-subtle` |
| `--color-border-subtle` | `#1e1e2a` | Every hairline. It is 1.2:1 on the ground, so decoration only |
| `--color-text-primary` | `#e8e8ec` | Headings, body text, the monogram and the wordmark (16.2:1) |
| `--color-text-muted` | `#8888a0` | Secondary text, labels, table headers, notes and the legal block (5.7:1) |
| `--color-accent-primary` | `#4a90d9` | Links, the primary button, step numbers, stat values, prices and the accent bar (5.9:1) |
| `--color-accent-hover` | `#5da0e9` | Hover only |
| `--color-error` | `#e74c3c` | A form field in error on `/intake`, beside a message that says what is wrong (5.2:1) |
| `color-surface-selected` | `#13131e` | A selected radio card on `/intake`: a literal in `intake.html`, not a variable |

In `index.html`, backwards-compat aliases (`--bg`, `--card`, `--card-border`, `--text`, `--text-secondary`, `--accent`, `--accent-hover`) point at the formalized tokens so existing CSS keeps working. `founder.html` sets its own short names to the same hex values (`--bg`, `--card`, `--line`, `--text`, `--muted`, `--accent`, `--accent-hover`), and `intake.html` uses the long names only.

## Typography

**IBM Plex Sans** for reading and **IBM Plex Mono** for anything a reader might copy or compare: identifiers, counts, prices, dates, labels and buttons. Both are under the SIL Open Font License (free for commercial use) and load from Google Fonts with `display=swap`. `index.html` loads:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&family=IBM+Plex+Mono:wght@400;500;700&display=swap">
```

Plex Mono 700 (for `stat-value` and `price`) and Plex Sans italic 400 (for `note-text`) joined that link on 2026-12-17; before then, browsers faked both. `founder.html` loads Plex Sans 400 to 700 and Plex Mono 400 and 500, with no italic, and `intake.html` loads the same plus Plex Mono 600. The Design System's README loads Plex Mono 700 for new work. A browser fakes any weight or italic that a page sets but does not load, so check a new `font-weight` or `font-style` against that page's link.

Fallback stack:
- `--font-body`: `"IBM Plex Sans", "Inter", "Helvetica Neue", "Arial", sans-serif`
- `--font-data`: `"IBM Plex Mono", "JetBrains Mono", "SF Mono", "Fira Code", "Consolas", monospace`

Type styles: the home page's (`index.html`), named as in the Design System's `tokens.json`, which lists the rest (`step-number`, `button-label`, `table-head`, `stat-label`, `price-unit`, `contact-link` and the form styles). The other two pages differ in a few places. `founder.html` sets its h1 at 44px / 1.05, its wordmark at 12px with 0.2em letter-spacing, its labels at 12px with 1.5px letter-spacing, and pads its sections 64px. `intake.html` sets its wordmark in mixed case at 18px, weight 600, and its h1 as an 11px Plex Mono label, and breaks at 899px.

| Style | Family | Size / line height | Weight | Use |
|---|---|---|---|---|
| `hero-title` | Plex Sans | 40px / 1.15 (28px under 768px) | 700 | The page's one h1 |
| `section-title` | Plex Sans | 28px / 1.6 | 700 | A section's h2 |
| `card-title` | Plex Sans | 17px / 1.6 | 600 | A card's h3 |
| `panel-title` | Plex Sans | 15px / 1.6 | 600 | A data panel's h3 |
| `lede` | Plex Sans | 17px / 1.7 (15px under 768px) | 400 | The hero paragraph and a section's lead |
| `body-text` | Plex Sans | 15px / 1.6 | 400 | Running text |
| `body-small` | Plex Sans | 14px / 1.6 | 400 | Card bodies and panel text |
| `note-text` | Plex Sans italic | 13px / 1.6 | 400 | The note under a sample or a table |
| `legal-text` | Plex Sans | 12px / 1.6 | 400 | The legal block |
| `wordmark` | Plex Sans | 13px / 1.6, letter-spacing 0.24em | 700 | TREVOR ROBEY, INC. |
| `label-caps` | Plex Mono | 11px / 1.6, letter-spacing 2px | 400 | Section and hero labels, in capitals |
| `table-cell` | Plex Mono | 13px / 1.6 | 400 | Table cells and identifiers (PMID, NCT, DOI) |
| `stat-value` | Plex Mono | 32px / 1.6 | 700 | A stat tile's number |
| `price` | Plex Mono | 28px / 1.6 (22px under 480px) | 700 | A price, exactly as `OFFERINGS.md` states it |

The scale this section used to show (a 48/56 display down to a 12/16 caption) is the Figma file's Typography page, which the site doesn't follow.

## Logo

### TR monogram

Geometric, sharp 90° corners, single-color, monospace-style stem widths (vertical = horizontal stroke). Reads as a ticker symbol — pharma analysts process two-letter monograms at a glance.

**Inline SVG (canonical, 140 × 64 viewBox)**:

```html
<svg viewBox="0 0 140 64" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
  <!-- T -->
  <rect x="0" y="0" width="64" height="12"/>
  <rect x="26" y="12" width="12" height="52"/>
  <!-- R -->
  <rect x="76" y="0" width="12" height="64"/>
  <rect x="88" y="0" width="40" height="12"/>
  <rect x="116" y="12" width="12" height="24"/>
  <rect x="88" y="24" width="40" height="12"/>
  <polygon points="104,36 116,36 128,64 116,64"/>
</svg>
```

Renders cleanly at 16/32/48/64/128/256/1024 px. `fill="currentColor"` lets parents control color via CSS `color`.

### Variants

Variants 1 to 4 are files in [`logo/`](logo/README.md), whose README lists them; the scale ladder is drawn in the Design System's Monogram preview. The two older PNGs in this folder,
`logo-300x150-transparent.png` and `logo-300x150-transparent-inc.png`, are superseded.

1. **Primary** — the mark in `--color-text-primary` on dark grounds (the default for trevorobeyinc.com and dark surfaces)
2. **Inverted** — the mark in `--color-bg-base` on white or light grounds (marketplace listings: Datarade, AWS, HuggingFace)
3. **Wordmark** — TR mark + "TREVOR ROBEY, INC." beneath in IBM Plex Sans Bold, letter-spacing 0.24em
4. **Accent underline** — the wordmark variant with a 2px `--color-accent-primary` bar between mark and wordmark, as at the top of trevorobeyinc.com
5. **Scale ladder** — the mark drawn at 16, 32, 48, 64 and 128 px tall, in the Design System's Monogram preview (no files)

### Favicon

Inline SVG `<link rel="icon" type="image/svg+xml">` data URL — geometric TR in `#4a90d9` on `#0a0a0f` square. Source in the production HTML head; a copy is `logo/tr-favicon.svg`.

## Logo usage rules

- **Don't** rotate, skew, distort, or recolor outside the token palette.
- **Don't** apply gradients, drop shadows, or rounded corners.
- **Do** use `currentColor` so the SVG inherits parent text color cleanly.
- **Do** preserve a clear-space margin equal to the height of the "T" top bar (12 units of the 140×64 viewBox, about 19% of the mark's height).
- Square logos (the AWS seller profile, the Google Business Profile): centre the mark with at least that clear space on every side. Its ink spans x 0 to 128 of the 140-unit box, so a square logo crops the viewBox to `0 0 128 64` to centre it. [`profile-images/`](profile-images/README.md) has them at the sizes each platform takes.

## Spacing, layout and corners

The home page's spacing values, in px: 4, 6, 8, 12, 14, 16, 20, 24, 28, 32, 36, 40, 48, 64, 72 and 96. The Design System's `tokens.json` says where each is used. `/intake` also uses 10 and 18, and `/founder` 3, 10, 18, 22, 44 and 56; those are not tokens. Sections are padded 72 (48 under 768px). The content column is 1080px at most, with 24px gutters; leads run to 760px, and the hero title and the legal block to 680px. Every corner is square: the live pages set no border-radius anywhere.

## Deploy recipe

The source is `workspace/collateral/landing-page/` in the engine folder (`/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations/`). A deploy is the operator's, after their approval. Copy the three pages:

```
SRC="/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations/workspace/collateral/landing-page"
cp "$SRC/index.html" "$SRC/intake.html" "$SRC/founder.html" /Users/myhome/trinc-landing-deploy/public/
```

Then either:
- **Dashboard upload**: https://dash.cloudflare.com/f3b10bacc7e94c72e445b078433aa1d4/workers/services/view/shy-grass-fccd/production → New deployment → drag the `trinc-landing-deploy` folder → Deploy
- **Wrangler CLI**: `cd /Users/myhome/trinc-landing-deploy && npx --yes wrangler@4.172.1 deploy`. The folder's `wrangler.jsonc` names the worker `shy-grass-fccd`. The version is pinned because wrangler 4.173 and later need Node 22.19 or later (the engine `CLAUDE.md`, "Website").

Cache propagates in ~30s. Verify with:

```
curl -sSI https://trevorobeyinc.com
curl -sS https://trevorobeyinc.com | grep -c -i drugbank   # must be 0
curl -sS https://trevorobeyinc.com | grep -c "IBM+Plex"     # must be 1
```

## Where to use this brand system

- **trevorobeyinc.com**: the home page, `/intake` and `/founder`.
- **Sales collateral and the pitch deck**: the Trial Design Benchmark Pack offer sheet and its ALS sample (US Letter; `workspace/collateral/one-pagers/` and `workspace/collateral/samples/`) and the deck (16:9; `workspace/collateral/pitch-deck/`). Their Claude sources are in `workspace/collateral/claude-artifacts/`.
- **AWS Marketplace seller profile and the Trial Graveyard Feed's listing** (in copy, only: *Being listed on AWS Marketplace as Data as a Service; not yet available to subscribe.*): the seller logo, the product logo and the three listing images in [`profile-images/`](profile-images/README.md), whose README says where each goes; https://trevorobeyinc.com is the canonical URL.
- **Google Business Profile**: the logo and the cover in `profile-images/`.
- **LinkedIn profile background**: `profile-images/linkedin-cover-1584x396.png`, which carries the disclosure in a line of its own, as does the About text in `founder-profiles/linkedin-updates.md`. The banner is the company speaking (the mark, the wordmark, the tagline, the site and the disclosure); the headline and the About keep the founder voice, as `personal-brand.md` puts it.
- **Datarade vendor profile**: use the inverted (dark-on-white) wordmark variant for the company logo upload; link the storefront "About" link to https://trevorobeyinc.com.
- **HuggingFace org page**: avatar = the square logo on dark, `profile-images/gbp-logo-2160x2160.png`; banner = primary wordmark variant on dark.
- **Email signature**: primary monogram (height 32px) + wordmark + trevor@trevorobeyinc.com + https://trevorobeyinc.com.
- **Cold email + 2-page sample teaser**: header uses the wordmark with accent underline.
- **Datarade / marketplace listing PDF deliverable**: cover page primary wordmark, citation tables in the `table-cell` style.

## Personal brand (founder voice)

Trevor's **personal / founder brand** — distinct from the company tagline, and it does **not**
replace it. Full detail: [`personal-brand.md`](./personal-brand.md).

**Lockup:**

> **Truth Seeker, Receipt Keeper.**
> *Real data beats sweet hallucination. You decide.*

- Handle (line 1): who he is — the "receipts" are the citations/evidence.
- Tagline (line 2), or on its own: **Real data beats sweet hallucination. You decide.**

**Company vs. founder (do not mix):**
- **Company voice** keeps the business tagline — *"Every citation, checked. Every risk, named. In days, not weeks."* — in the landing-page hero, marketplace listings, OFFERINGS / README / product-catalog, and legal docs.
- **Founder voice** uses the personal brand — in the personal email signature, LinkedIn personal profile, "about the founder" blurbs, a founder's-note / author byline on deliverables, and personal outbound sign-offs.

**Personal email signature (founder voice):**

```
Trevor Robey
Founder, Trevor Robey, INC. (Intelligence Network Citations)
Truth Seeker, Receipt Keeper. — Real data beats sweet hallucination. You decide.
trevor@trevorobeyinc.com · https://trevorobeyinc.com
```

## Open items

- The og:image in `profile-images/` isn't on the site yet: adding its tag to the pages and deploying them is a website change, for the operator to approve.
- The square cover in `google-business-profile/` is superseded by `profile-images/gbp-cover-1080x1080.png` once that is uploaded; it is left in place until then.
- The Figma file isn't kept in step with the site; `figma-reference.md` says what it held.
