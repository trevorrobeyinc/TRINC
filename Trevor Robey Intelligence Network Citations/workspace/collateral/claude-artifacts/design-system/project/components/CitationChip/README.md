A citation chip shows one cited identifier with the result of its registry check, for places that show identifiers one at a time: a report excerpt, a slide, a listing. An intentional addition: the live pages list identifiers in a DataTable and have no chip yet, so this one is built from the same tokens.

- Three parts, outlined in `color-border-subtle` on `color-surface-raised`: the identifier type (NCT, PMID, PMCID, DOI) in `table-head` capitals, the identifier as a link to its record in `color-accent-primary`, and the status word.
- The status word is the reproducibility manifest's own, in capitals: VERIFIED in `color-text-primary`; UNRESOLVED in `color-error`, with a `color-error` outline; UNCHECKED in `color-text-muted`. The word carries the meaning, and colour only repeats it.
- Show a status only as the run's manifest recorded it. VERIFIED means the record exists at its registry when the report was assembled, not that it supports the sentence citing it.
- The preview's UNRESOLVED and UNCHECKED chips use placeholders (NCT0XXXXXXX, 10.XXXX/XXXXX), so no real record is shown in a state it isn't in. Do the same in any example.
- In running text a chip stays on one line and sits in the line; use it sparingly. A list of identifiers is a DataTable.
- The consumer supplies the type, the identifier, its link and the manifest's status.
