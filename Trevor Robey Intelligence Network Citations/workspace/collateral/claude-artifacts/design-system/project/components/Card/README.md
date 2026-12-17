A card raises one unit of content, such as a pipeline step or an offer, on `color-surface-raised` with a hairline outline. Hand-written from `workspace/collateral/landing-page/index.html` (`.pipeline-step`, `.pricing-card`).

- Step card: a `step-number` in `color-accent-primary` (01 — Scout), then a `card-title`, then `body-small` in `color-text-muted`. Pad it `space-28`.
- Pricing card: a `card-title`, the `price` in `color-accent-primary`, a `price-unit`, an en-dash list in `body-small`, then one button. Pad it `space-36` by `space-28`; the list grows so the buttons of a row line up at the bottom.
- Mark the lead offer with `is-featured`: its outline turns `color-accent-primary`. Only one card a row is featured.
- Take every price, unit and list line from `OFFERINGS.md` and the live page, word for word. The preview leaves out the live card's last line, which points at the sample above it on the page.
- Grid cards two a row with a `space-16` gap; under `bp-768` they take one column.
- No shadow, no radius, no coloured edge: the outline is the card.
- The consumer supplies the heading, the text, and for a pricing card the price, its unit, the lines and the button.
