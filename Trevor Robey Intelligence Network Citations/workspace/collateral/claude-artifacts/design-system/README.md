# Design system: the Phase 3 Claude Design System (2026-12-17)

`project/` is the source of the Design System artifact "Trevor Robey, INC.".
- Artifact slug `9c8e0b12-9525-4282-a0b1-7f08b3673110`, https://claude.ai/artifact/LLG47A6uXFB7txkpWJ9F2o.
- Version `1797495905-074a` (2026-12-17), 27 files plus 14 uploads.
- It's private to the operator.

It was built from the live site at main `9bf82d7e` (`../../landing-page/`). Where `01-brand-system/brand-system.md`
disagrees with the site, the site wins and the doc was corrected.
- `tokens.json` holds the site's colours, its IBM Plex type styles, and the spacing, layout, border and breakpoint
  values its CSS uses. The README is the brand book.
- The components are static previews hand-written from the live markup. `components/bundle.css` styles them.
  CitationChip is an addition that the site doesn't use yet.
- The logos are the artifact's uploads, not files in this folder.
  - The Logos group is rendered from `01-brand-system/logo/` by `../render-exports.cjs` (jobs in
    `../phase3-exports.json`).
  - The Legacy group is the two older PNGs in `01-brand-system/`.

This folder records what was published. Edits made on the artifact's page aren't synced back here.
