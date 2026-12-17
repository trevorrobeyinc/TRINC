The TR monogram and its lockups as files, for places that can't take the inline SVG: uploads, documents and other tools. They are the files in `01-brand-system/logo/`, a folder added in `1a9a74a8`. The monogram and favicon SVGs are written by hand from the site's inline SVG; the lockups are rendered from `logo/src/` by `render-exports.cjs` and copy the brand mark at the top of the home page at main `9bf82d7e`. Each file's ink is fixed, so pick the one made for its ground.

| File | What | Ink | Ground |
|---|---|---|---|
| `tr-monogram-light.svg` | The mark | `color-text-primary` #e8e8ec | Dark |
| `tr-monogram-dark.svg` | The mark: the Inverted variant | `color-bg-base` #0a0a0f | White or light |
| `tr-monogram-accent.svg` | The mark | `color-accent-primary` #4a90d9 | Dark, where the mark is the only accent |
| `tr-favicon.svg` | The favicon: the mark redrawn with 2px strokes on a 32 × 32 square | `color-accent-primary` on `color-bg-base` | Its own square; browser tabs and icons under 16px |
| `tr-lockup-accent-light.svg`, `.png` | Mark, accent bar and wordmark: the site's lockup | `color-text-primary`, bar `color-accent-primary` | Dark |
| `tr-lockup-accent-dark.svg`, `.png` | The same | `color-bg-base`, bar `color-accent-primary` | White or light |
| `tr-lockup-wordmark-light.svg`, `.png` | Mark over the wordmark | `color-text-primary` | Dark |
| `tr-lockup-wordmark-dark.svg`, `.png` | The same | `color-bg-base` | White or light |

- `light` and `dark` name the ink, not the ground: light ink goes on dark grounds.
- The monogram files are the canonical 140 × 64 geometry, filled flat, with no ground of their own.
- The lockups are drawn at four times the site's size: the mark 192px tall, the bar 420 × 8, the wordmark 52px. Their wordmark is outlined (the letters are paths), so the SVGs need no font. The PNGs are 732px wide on a transparent ground.
- Keep 12 units of clear space, the T's top bar, on every side of any of them.
- A logo is a mark, not a surface: a lockup's wordmark is part of the mark, so no logo file carries the disclosure. The page, listing or document a logo sits on carries it (see Disclosure).
