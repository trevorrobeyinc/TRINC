# EIN Confirmation Letter

> **Status: ISSUED 2026-12-13 (IRS Notice CP575G; the Record below).** The notice lists no
> employment-tax filing requirement (the application answered "no employees"), and its Form 8832 / 2553
> paragraph is the IRS's standard LLC text: no election was made, so the LLC stays a disregarded
> single-member LLC. Next: the business bank account, then the AWS Support case. Order of the open
> filings: [`../compliance/compliance-calendar.md`](../compliance/compliance-calendar.md).
>
> **Name on the IRS record (2026-12-13).** The notice's name lines read `TREVOR ROBEY INTELLIGENCE
> NETWORK` / `TREVOR ROBEY SOLE MBR`, without "CITATIONS LLC"; the name control is `TREV`. That is the cut
> the filing walk-through expected: the IRS manual caps a name line at 35 characters, and the full name
> has 47. Applications still use the full legal name from the Articles. If a bank or AWS questions the
> difference, the notice says to send corrections to the address at its top, and a Letter 147C
> (800-829-4933) shows the name the IRS has on file.
>
> **W-9s stay on the owner (the default disregarded LLC).** Line 1 is the owner's name, line 2 the LLC's,
> and the TIN is the owner's SSN; this EIN goes on a W-9 only if the LLC elects corporate tax treatment
> (`../../03-platforms/aws-data-exchange/legal-name-change-request.md` § Tax interview).
>
> **Where the EIN does — and does not — come from (verified 2026-07-22).** The EIN is a **federal
> IRS** identifier. It is **NOT** issued by, stored in, or retrievable from **bizfileOnline / the
> California Secretary of State**. Verified against both CA artifacts on file: the
> [filing receipt](./receipt-articles-of-organization-2026-05-06.pdf) (Receipt No. 13704001;
> Document No. B20260217250) and the certified copy (Certificate No. 457169837) — **neither contains
> an EIN**. Neither CA form collects one: Articles of Organization (LLC-1) captures name, address,
> agent for service of process, and management structure; the Statement of Information (LLC-12)
> doesn't ask either. So no California filing will ever produce an EIN.
>
> **How to get it:** apply free + instantly online at
> <https://www.irs.gov/businesses/small-businesses-self-employed/apply-for-an-employer-identification-number-ein-online>
> (Form SS-4 equivalent). The confirmation arrives as **IRS Notice CP 575** — save that PDF and
> record its details here. If CP 575 is ever lost, request a **Letter 147C** from the IRS instead.
>
> **What it unblocks:** (1) business bank account (Mercury/Relay), (2) the **AWS Marketplace "Legal
> business name"** update — AWS wants stamped Articles **+ EIN** via a Support case, which is why
> that field still reads the wordmark "Trevor Robey Inc"; (3) Global KYC business verification, if
> it is ever needed (currently ruled out — see `03-platforms/business-identity-map.md`).
> It does **NOT** gate AWS disbursement — that was completed 2026-07-22 on the existing US ACH
> account, without an EIN.
>
> **Application rules (irs.gov page, updated 2026-10-16, read 2026-10-21):** one sitting, no saving;
> the session expires after 15 minutes idle; one EIN per responsible party per day; hours Mon–Fri
> 6:00 a.m.–1:00 a.m. ET, Sat 6:00 a.m.–9:00 p.m. ET, Sun 6:00 p.m.–midnight ET; an approved EIN is
> issued immediately online with a confirmation letter to print. Every answer, pre-filled:
> [`../compliance/filing-walkthrough-2026-10.md`](../compliance/filing-walkthrough-2026-10.md) § 1.

## Record (fill in from the confirmation letter; never paste the responsible party's SSN here)

| Field | Value |
|---|---|
| EIN | 43-3457305 |
| Date issued | 2026-12-13 (IRS Notice CP575G, Philadelphia) |
| Legal name as the IRS recorded it | `TREVOR ROBEY INTELLIGENCE NETWORK` / `TREVOR ROBEY SOLE MBR` (name control `TREV`); address = the principal office in `certificate-of-formation.md` |
| Confirmation letter (CP 575) saved at | `~/Downloads/CP_575_G.pdf` on 2026-12-13, outside the repo; update this cell if it moves. The IRS sends it only once (a lost copy → Letter 147C) |
| Then | business bank account → AWS Support case for the seller "Legal business name" |
