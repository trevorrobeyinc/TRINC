# TR logo files

The canonical TR monogram is the 140 × 64 SVG in [`../brand-system.md`](../brand-system.md), under "Logo". These
files fix its ink, for places that can't use `currentColor`, and add two lockups: the one at the top of
trevorobeyinc.com (the mark, the accent bar and the wordmark) and a plain one (the mark over the wordmark).

| File | What | Ink | Use it on |
|---|---|---|---|
| `tr-monogram-light.svg` | Primary: the mark alone | `#e8e8ec` (`color-text-primary`) | dark grounds |
| `tr-monogram-dark.svg` | Inverted: the mark alone | `#0a0a0f` (`color-bg-base`) | white or light grounds |
| `tr-monogram-accent.svg` | The mark in the accent | `#4a90d9` (`color-accent-primary`) | dark grounds |
| `tr-favicon.svg` | The site's favicon, copied from the `<head>` of `index.html`: a 32 × 32 TR at 2px strokes | `#4a90d9` on `#0a0a0f` | its own square |
| `tr-lockup-wordmark-light.svg`, `.png` | Wordmark: the mark over "TREVOR ROBEY, INC." | `#e8e8ec` | dark grounds |
| `tr-lockup-wordmark-dark.svg`, `.png` | The same | `#0a0a0f` | light grounds |
| `tr-lockup-accent-light.svg`, `.png` | Accent underline: mark, a 2px accent bar, wordmark, as at the top of trevorobeyinc.com | `#e8e8ec`, bar `#4a90d9` | dark grounds |
| `tr-lockup-accent-dark.svg`, `.png` | The same | `#0a0a0f`, bar `#4a90d9` | light grounds |

- The lockups are the home page's brand mark at four times its size: the mark 192px tall, 48px gaps, the bar
  8 × 420px, the wordmark in IBM Plex Sans Bold at 52px with 0.24em letter-spacing.
- The SVG lockups are outlined: their letters are shapes, so they show the same without the font. The PNGs have a
  transparent background, 732px wide.
- Keep clear space round the mark equal to the T's top bar (12 units of the 140 × 64 box).
- The monogram and favicon SVGs are written by hand, from the site's inline SVG and its `<head>`; nothing renders
  them. Rebuild the lockups from `src/` with
  `node "/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations/workspace/collateral/claude-artifacts/render-exports.cjs" --only 01-brand-system/logo`.
  It needs a network connection, for IBM Plex from Google Fonts, and stops if the font doesn't load.
- The two older PNGs in the folder above, `logo-300x150-transparent.png` and `logo-300x150-transparent-inc.png`,
  are superseded. The first cuts its text off. The second sets the wordmark in another face and starts its second
  line with the comma. Use the files here instead.
