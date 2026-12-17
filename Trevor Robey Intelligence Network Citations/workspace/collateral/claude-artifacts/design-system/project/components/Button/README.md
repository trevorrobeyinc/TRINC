A button sends the reader to the next step: the primary to the one action the view exists for, the secondary to an alternative. Hand-written from `workspace/collateral/landing-page/index.html` (`.cta`, `.cta-secondary`) and `intake.html` (`#submit-btn`).

- Use one primary a view, for its main step (Request a Benchmark). Put the alternatives (Request Sample Deliverable, Founder portfolio →) in secondaries.
- Write the label as a verb phrase that says where it goes, in the `button-label` style: Plex Mono capitals, 13px, 1px spacing. Add → only when the button leaves the page.
- Primary: a `color-accent-primary` fill with `color-bg-base` text (5.9:1); the fill turns `color-accent-hover` on hover. Secondary: transparent, a 1px `color-accent-primary` outline and text, filling with the accent on hover.
- Pad it `space-14` by `space-28`. On a 1.6 line that makes it about 49px tall, a full touch target. Square corners.
- Space buttons in a row `space-12` to `space-16` apart, and let the row wrap.
- Focus shows a `focus-ring` outline in `color-accent-primary` at `focus-offset`.
- Use a real `<a href>` to go somewhere and a `<button>` to submit a form, never a styled `<div>`.
- The consumer supplies the label and the destination.
