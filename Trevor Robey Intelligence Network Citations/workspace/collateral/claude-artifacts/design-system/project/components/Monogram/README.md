The TR monogram is seven shapes on a 140 × 64 grid, every stroke 12 units, drawn in `currentColor` so its ground sets its ink. Hand-written from `workspace/collateral/landing-page/index.html` (`.brand-mark`) and the Logo section of `01-brand-system/brand-system.md`.

Inline it with this SVG, unchanged:

```html
<svg viewBox="0 0 140 64" fill="currentColor" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Trevor Robey, INC.">
  <rect x="0" y="0" width="64" height="12"/><rect x="26" y="12" width="12" height="52"/>
  <rect x="76" y="0" width="12" height="64"/><rect x="88" y="0" width="40" height="12"/>
  <rect x="116" y="12" width="12" height="24"/><rect x="88" y="24" width="40" height="12"/>
  <polygon points="104,36 116,36 128,64 116,64"/>
</svg>
```

- **Primary**: the mark in `color-text-primary` on dark grounds. The default.
- **Inverted**: the mark in `color-bg-base` on white, as a marketplace page shows it. White is the host page's, not a brand token.
- **Wordmark**: the mark over the `wordmark`, TREVOR ROBEY, INC., `space-12` apart.
- **Accent underline**: the mark, then a `border-accent` bar in `color-accent-primary` as wide as the mark (105px at 48px tall), then the wordmark, each `space-12` apart. This is the lockup at the top of trevorobeyinc.com.
- **Scale ladder**: the mark holds at 16, 32, 48, 64 and 128px tall. Below 16px use the favicon (Logos, `tr-favicon.svg`), which redraws it with 2px strokes on a 32 × 32 square.
- Size it by height; the width follows at 140 to 64.
- The ink spans x 0 to 128 of the grid; the last 12 units are space. To centre the mark alone in a box, as a square logo does, crop the viewBox to `0 0 128 64` and size it at 128 to 64.
- Keep clear space equal to the T's top bar, 12 units, on every side.
- Next to the written name, give it `aria-hidden="true"`; alone, `role="img"` with `aria-label="Trevor Robey, INC."`.
- Where `currentColor` can't reach (an `<img>`, a marketplace upload), use the files under Logos, whose ink is fixed.
- The consumer supplies the height and the ground.
