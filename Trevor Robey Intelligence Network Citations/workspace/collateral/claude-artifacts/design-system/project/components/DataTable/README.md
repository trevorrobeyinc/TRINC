A data table lists records a reader can check one by one, each identifier linked to its registry. Hand-written from `workspace/collateral/landing-page/index.html` (`.sample-citations`, `.citation-table`).

- Set the whole table in Plex Mono: cells in `table-cell`, headers in `table-head` capitals and `color-text-muted`, weight 400.
- Rule each row with a `border-hairline` of `color-border-subtle`; the last row has none. Pad cells `space-8` by `space-12`.
- Link every identifier to its own record: `https://clinicaltrials.gov/study/<NCT>`, `https://pubmed.ncbi.nlm.nih.gov/<PMID>/`, `https://doi.org/<DOI>`.
- Put a table in a `color-surface-raised` panel with a `panel-title` when it stands alone, and add a `note-text` under it that says where the rows came from and what re-resolution does and does not confirm.
- Wide tables scroll inside their own box on narrow screens; the page never scrolls sideways.
- Show only identifiers a run actually cited and its manifest recorded. Never invent a row to fill a table.
- The consumer supplies the columns, the rows and the note.
