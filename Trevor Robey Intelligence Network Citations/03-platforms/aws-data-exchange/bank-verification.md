# AWS — bank verification

> **Status: ✅ COMPLETED (verified live in console 2026-07-22).** A US-based ACH bank
> account (ending **262**) is on file as the AWS Marketplace payout account; AWS shows
> bank-account verification as **"Not required"** for this account. Combined with the
> disbursement method added 2026-07-22, the payout path is fully configured — Marketplace
> Account status = **"Publish paid and free products."**
>
> **The account ending 262 is the operator's personal Varo account (operator, 2026-12-10).** Varo has no
> business account, and its Bank Account Agreement (February 2026) says the account "is not designed for
> business use" and may be closed if Varo finds it used for business. No payout has landed yet (revenue
> $0, nothing listed). **Replace it with the LLC's business account before the first paid listing goes
> live**: EIN, then the business account (`../../00-business-formation/banking/`), then swap the payout
> account in the AWS Marketplace Management Portal → Settings.
>
> Account/routing numbers are intentionally **not** stored in this repo. Source of truth is
> the AWS Marketplace Management Portal → Settings (operator-only, AdministratorAccess). See
> [`seller-registration.md`](seller-registration.md) and
> [`../business-identity-map.md`](../business-identity-map.md) §"Live AWS console check".
