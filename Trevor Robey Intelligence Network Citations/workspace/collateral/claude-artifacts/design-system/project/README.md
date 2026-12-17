Trevor Robey, INC. sells citation-traced biomedical due diligence to biotech investors and pharma business development. Its readers work in data terminals all day, so the look is a terminal's: a near-black ground, monospace for anything that can be checked, one blue accent, square corners and hairline rules. Nothing decorates; the data is the picture.

## Words

- Lead with what a reader can check: identifiers, counts, dates and the registry that confirmed them. Lead with verifiability, not with AI.
- Write technically and plainly: no hype, no superlatives, no exclamation marks.
- Use the tagline and the elevator word for word.
  - Tagline: *Every citation, checked. Every risk, named. In days, not weeks.*
  - Elevator: *Citation-traced biomedical due diligence for biotech investors and pharma BD. Five days. Every cited paper and trial checked twice, against the evidence retrieved and at its registry, with retractions screened and anything unconfirmed flagged. Audit trail included.*
- Describe the citation check only as it runs. Each cited identifier is checked against the evidence the run retrieved. Cited papers are screened for retraction against Crossref and PubMed. When the report is assembled, every cited paper and trial is re-resolved at its registry and recorded VERIFIED, UNRESOLVED or UNCHECKED in the reproducibility manifest. Re-resolution confirms that a record exists, not that it supports the sentence citing it: say so where a reader could think otherwise.
- Give a count of verified identifiers only as a manifest's VERIFIED count, with its total: *38 of 38 VERIFIED*.
- Take prices, turnaround and offer names only from `OFFERINGS.md`, exactly as written. Never compute, round or invent one. A product that is not on sale yet says so in the words its owner approved.
- Name no customer, result or testimonial that does not exist.
- Write the wordmark **Trevor Robey, INC.**, with its comma and INC in capitals. INC stands for Intelligence Network Citations: it is a backronym, never a company suffix. On the mark it is set in capitals, TREVOR ROBEY, INC.
- Close every customer-facing piece with the disclosure, word for word, and the credit: *Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited liability company.* and *Powered by TRINC.* (see Disclosure).
- Keep the company voice and the founder voice apart. The company speaks in the tagline. The founder's personal line belongs only on the founder's own profiles, signature and notes (`01-brand-system/personal-brand.md`).

## Colour

- One dark theme. Ground every page in `color-bg-base`. Raise cards, tiles and panels on `color-surface-raised`, always outlined with a `border-hairline` of `color-border-subtle`.
- Set text in `color-text-primary`, and secondary text, labels, table headers, notes and the legal block in `color-text-muted`.
- Spend `color-accent-primary` on what a reader acts on or compares: links, the primary button, the hero label, step numbers, stat values, prices, the accent bar, a featured card's outline and focus rings. Use `color-accent-hover` for hover only.
- Use `color-error` only for a form field in error, beside a message that says what is wrong.
- Add no other hue, tint, gradient, shadow or transparency.
- Measured contrast: `color-text-primary` 16.2:1 and `color-text-muted` 5.7:1 on `color-bg-base`; `color-accent-primary` 5.9:1; `color-error` 5.2:1. `color-border-subtle` is 1.2:1, so it is decoration only: name every control with a visible label, never with its border alone.

## Type

- Two faces of one family, both under the SIL Open Font License: IBM Plex Sans (`font-body`) for reading, and IBM Plex Mono (`font-data`) for anything a reader might copy or compare: identifiers, counts, prices, dates, labels and buttons.
- Load them from Google Fonts: `https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;700&display=swap`.
- Set running text in `body-text`, 15px on 1.6. A page has one `hero-title`. A section opens with a `label-caps` over a `section-title`. A card's `card-title` sits over `body-small`.
- Set labels, step numbers, table headers, stat labels, field labels and buttons in Plex Mono capitals, spaced as their styles say (`label-caps` 2px, the others 1px to 1.5px). Never set running prose in capitals.
- Emphasise with weight (600 or 700) or with `color-accent-primary`, never with a new size.

## Layout

- Centre one column, `container-max` wide at most, with `container-gutter` on each side. Run leads, lists and panels to `measure-text` at most; the hero title and the legal block to `measure-hero`.
- Stack sections with `space-72` above and below (`space-48` under `bp-768`), each closed by a `border-hairline` rule in `color-border-subtle`.
- Grid cards and tiles with a `space-16` gap: two cards a row, four stat tiles a row. Under `bp-768`, cards take one column and stat tiles two; under `bp-340`, tiles take one.
- Pad cards `space-28`, stat tiles `space-24`, pricing cards `space-36` by `space-28`.
- Keep every corner square (`radius-none`). Separate with hairlines, never shadows.

## Components

- **Button**: the primary is `color-accent-primary` with `color-bg-base` text; the secondary is outlined in the accent and fills with it on hover. Plex Mono capitals. One primary a view.
- **Card**, **StatTile** and **StatusPanel**: panels on `color-surface-raised`, or outlined on the ground for the status panel.
- **DataTable**: Plex Mono at 13px, hairline rows, each identifier a link to its registry record.
- **CitationChip**: one identifier with its registry result, for places that show one at a time.
- **SectionHeader**, **FormField**, **Disclosure** and **Monogram**: as their guidelines say.

## Logo

- The TR monogram is seven shapes on a 140 × 64 grid, every stroke 12 units. Use the files under Logos, or inline the SVG from Monogram, which takes `currentColor`. Never redraw it.
- On dark grounds the mark is `color-text-primary`; on white it is `color-bg-base`.
- The lockup on trevorobeyinc.com stacks the mark (48px tall), a `border-accent` bar in `color-accent-primary` as wide as the mark (105px), and the `wordmark`, `space-12` apart.
- Keep clear space equal to the T's top bar (12 units) on every side. Don't rotate, skew, stretch, round, shade, outline or recolour it outside these tokens.

## Iconography

There is no icon set. Use words; an en dash in `color-accent-primary` as a list bullet; and → in button text where it points somewhere. No emoji, illustrations or stock photography.

## Surfaces

- trevorobeyinc.com: the home page, `/intake` and `/founder`.
- The Trial Design Benchmark Pack offer sheet and its ALS sample (US Letter), and the pitch deck (16:9).
- AWS Marketplace: the seller profile and the Trial Graveyard Feed's listing. Say of the feed only: *Being listed on AWS Marketplace as Data as a Service; not yet available to subscribe.* They take the monogram or the lockup as their logo.
- The LinkedIn profile background and the Google Business Profile: profile images only.

## Not synced

- The live CSS has no spacing, radius, layout, border or breakpoint variables: those tokens name the values the home page's rules use. `color-surface-selected` is a literal in `intake.html`.
- The other two pages use a few values of their own. `/intake` spaces with 10px and 18px, breaks at 899px, and sets its wordmark at 18px, weight 600, in mixed case. `/founder` spaces with 3, 10, 18, 22, 44 and 56px, sets its h1 at 44px on 1.05, its wordmark at 12px with 0.2em spacing, and its labels at 12px with 1.5px spacing. They are not tokens: new work uses the scale above.
- Not made tokens: the short names holding the same colours. In `index.html`, `--bg`, `--card`, `--card-border`, `--text`, `--text-secondary`, `--accent` and `--accent-hover` are aliases of the token names; `founder.html` declares its own short set as literal hex (`--bg`, `--card`, `--line`, `--text`, `--muted`, `--accent`, `--accent-hover`); `intake.html` uses the token names only. Use the token names in new work.
- No font files: IBM Plex loads from Google Fonts.
- No component library exists to build. Every component is a static preview hand-written from the live markup and styled by `components/bundle.css`. CitationChip is an addition the site doesn't use yet.
- The Figma file of April 2026 is history (`01-brand-system/figma-reference.md`). Its type scale, a 48/56 display and so on, was never the site's; the styles here and in `brand-system.md` are.
