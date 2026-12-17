# The Trial Graveyard Feed on AWS Marketplace, as Data as a Service (DaaS)

> **Decided by the operator on 2026-12-16** in the Desktop Claude Code build-out session. "You" is the operator and
> "I" is Claude. Every AWS console action is yours; my AWS access is read-only. Prices come only from `OFFERINGS.md`,
> and none is set in this folder.

## Why this folder exists

AWS announced the end of AWS Data Exchange (ADX) on 2026-12-15:
- From 2027-01-15 it takes no new products and no new subscribers.
- It ends on 2028-02-28.
- No ADX product of ours was ever listed, so nothing live is affected.

Its replacement is **Data as a Service (DaaS) on AWS Marketplace**, live since 2026-12-15, with no deadline. AWS still
bills the buyer and pays the seller, with a 3% fee on public offers, the same as ADX. The difference is that the seller
hosts the delivery.

What this replaces:
- The console steps in `../aws-data-exchange/` and the feed's `UPLOAD-RUNBOOK.md` and `offers.md` no longer apply. Each
  carries a "Superseded" banner.
- The seller-account facts in `../aws-data-exchange/` still hold: the account, its access, the payout and the tax
  interview.

## Your decisions (2026-12-16)

1. **DaaS first.** The app, the website and design are paused
   (`../../product-strategy/business-buildout-plan-2026-12.md`).
2. **One AWS stack, `trinc-daas-feed`.** It is the infra freeze's one exception (`STATUS.md`, "Not doing now").
3. **Contract pricing:** a fixed price for a term. There's no usage metering, so nothing runs on a schedule.
4. **One product:** all 12 areas, at one price.

Still open, in [`decision-sheet.md`](decision-sheet.md):
- the price and durations;
- auto-renew;
- a free trial;
- the refund text, the legal terms and the countries;
- how long registration records are kept;
- the access-time promise.

## What DaaS asks of a seller

From AWS's documentation, read on 2026-12-16 (sources at the end).

- **A fulfillment (registration) URL.**
  - It must use HTTPS, be at most 2,048 characters, and be reachable by AWS Marketplace.
  - When a buyer chooses "Set up your account", their browser POSTs a form to it. The form carries
    `x-amzn-marketplace-token`.
  - It also carries a product id and an agreement id, which AWS says to treat as unverified input.
  - A token expires after 4 hours, and every visit issues a new one.
- **`ResolveCustomer`** on the Marketplace Metering Service.
  - It must be called from the seller account.
  - It returns `CustomerAWSAccountId`, `LicenseArn`, `ProductCode` and `Metadata.AgreementId`; for DaaS there's no
    `CustomerIdentifier`.
  - Check that the product code is ours, and store the buyer as pending.
  - Grant access only after the "License Updated" event.
- **One record per buyer account.** A repeat visit with the same `LicenseArn` keeps the record as it is. A different
  `LicenseArn` means a new agreement, which replaces the stored one.
- **A missing, invalid or expired token** gets a page telling the buyer to go back to AWS Marketplace and choose "Set up
  your account" again.
- **A manual step is allowed:** a contact form, then a page saying access is being set up, how long it takes and how to
  reach you.
- **Events** arrive on EventBridge's default bus in us-east-1, from the source `aws.agreement-marketplace`. Among them:
  - Purchase Agreement Created, Amended and Ended;
  - License Updated and License Deprovisioned;
  - Buyer Eligibility Updated.
- **Delivery by S3:** grant the buyer's account read access, keep Requester Pays on, and remove the grant when the
  agreement ends.
- **Listing rules:**
  - a refund policy, legal terms and country availability;
  - a data-handling disclosure;
  - no sensitive personal data, which includes personal health information.
- **Testing:** a second AWS account (not the seller's), added to the product's allowlist while it's Limited.

## The design

One CloudFormation stack, `trinc-daas-feed`, in us-east-1, where Marketplace's events and `ResolveCustomer` live. It
runs on an IAM role, so no AWS key is stored anywhere. At this scale it costs well under $1 a month.

| Resource | Name | What it does |
|---|---|---|
| S3 bucket | `trinc-daas-feed-<account id>` | Holds the feed under `current/` and `revisions/<as_of>/`. Block Public Access is on, and so are SSE-S3 encryption and versioning. ACLs are off, and requests without TLS are refused. Only the accounts in `BuyerAccountIds` can list and read it, paying for their own downloads (Requester Pays). The bucket is kept if the stack is deleted. |
| Lambda function and function URL | `trinc-daas-registration` | The registration page (Node.js 24, no dependencies to package). Its flow is described below. |
| DynamoDB table | `trinc-daas-registrations` | One record per buyer AWS account. On-demand, with point-in-time recovery; kept if the stack is deleted. |
| SNS topic, with an email subscription | `AlertEmail` | An email for every registration, every contact form and every Marketplace event. |
| EventBridge rule | `trinc-daas-marketplace-events` | Sends every `aws.agreement-marketplace` event to the topic and to the event log. |
| CloudWatch log group | `/aws/events/trinc-daas-marketplace-events` | The permanent record of Marketplace events. It never expires and is kept if the stack is deleted. |
| CloudWatch log group | `/aws/lambda/trinc-daas-registration` | The page's own log, kept a year. It never holds a token or contact details. |
| IAM role | generated | The page's only permissions: `ResolveCustomer`, its own table, its own topic and its own log. |

**The registration page's flow:**
1. It resolves the token as soon as it arrives.
2. It refuses any product code but ours, and refuses everything until `ProductCode` is set.
3. It saves or updates the buyer's record and emails you.
4. It shows a short contact form: name, work email, company, use case.
5. When the form comes back, it saves the details and emails you again.
6. It tells the buyer when access arrives.

Every value it shows is escaped, every input has a size cap, and it never logs the token. An unexpected failure
(ResolveCustomer or the table erroring) emails you too. A bad or expired token only shows the buyer a page telling
them to try again, so junk requests to the public URL can't fill your inbox.

**"Kept if the stack is deleted"** is CloudFormation's `RetainExceptOnCreate`. It keeps the bucket, the table and
the event log when the stack is deleted, but removes them if the very first creation fails and rolls back. So a failed
first deploy leaves nothing behind to block a retry. That is also why the table has no deletion protection: it would
stop that rollback. Point-in-time recovery protects the data instead.

**Access is a stack parameter.** To give or remove a buyer's access, you update the stack with a new `BuyerAccountIds`
list. No one edits a policy by hand, and the stack's history is the audit trail.

**Facts the design rests on** (checked 2026-12-16):
- **Requester Pays:** `AWS::S3::Bucket` has no property for it, so you switch it on once in the S3 console.
- **Inline code:** a function's inline code (`Code.ZipFile`) may reach a 4 MB zip. So the handler ships inside the
  template, and you upload one file.
- **Function URL permissions:** since October 2025, a public function URL needs both `lambda:InvokeFunctionUrl` and
  `lambda:InvokeFunction`, the latter limited to calls made through the URL. CloudFormation doesn't add them, so the
  template does.
- **Runtime:** Node.js 22 on Lambda is deprecated on 2027-05-30, so the stack uses Node.js 24, deprecated on
  2028-04-30. Node.js 26 (2029-04-30) is the next move.
- **The SDK:** every Lambda Node.js runtime includes the AWS SDK for JavaScript v3.
- **The buyer list:** CloudFormation applies a comma-separated list parameter's `AllowedPattern` to each value, after
  trimming spaces. So `BuyerAccountIds` checks every entry for 12 digits, and an empty list is allowed.
- **Rollback:** `RetainExceptOnCreate` deletes a resource only when the operation that created it rolls back, and keeps
  it for every other operation.
- **The events:** a license event names the buyer's account at `detail.acceptor.accountId` and the license at
  `detail.license.arn`. The runbook matches an event to a registration by those two fields.

Checked by AWS: the deploy on 2026-12-16 was the template's first real check, and it passed (below).

## Live (deployed 2026-12-16)

Deployed from commit `580957e7`'s template, in Claude in Chrome at your request, after your own sign-in
(AdministratorAccess, us-east-1). Submitted at 18:13:08 PST; **CREATE_COMPLETE at 18:14:25 PST**, with 49 events,
15 of 15 resources and no failure.

| Output | Value |
|---|---|
| Stack ID | `arn:aws:cloudformation:us-east-1:833390816446:stack/trinc-daas-feed/66db64c0-f9bf-11f1-9782-12fff70e5e03` |
| RegistrationPageUrl | `https://bbu36hqgsiihxaqdklbf63x3ay0rfgth.lambda-url.us-east-1.on.aws/` (Partner Central's fulfillment URL, runbook step 4) |
| FeedBucketName | `trinc-daas-feed-833390816446` |
| RegistrationTableName | `trinc-daas-registrations` |
| AlertTopicArn | `arn:aws:sns:us-east-1:833390816446:trinc-daas-alerts` |
| MarketplaceEventLogName | `/aws/events/trinc-daas-marketplace-events` |
| RegistrationLogName | `/aws/lambda/trinc-daas-registration` |

**Checked the same evening, read-only:**
- **The page, from outside:** a GET answers 200 with "Registration for the Trial Graveyard Feed", the disclosure, the
  CSP, `no-store`, `nosniff` and `no-referrer`. A POST with a test token answers 403 "Registration not open yet"; that
  path never calls ResolveCustomer or the alert topic.
- **The bucket:** anonymous requests get 403 AccessDenied (404 before the deploy). Block all public access is on, for
  the bucket and for the account. The policy's one statement is `DenyInsecureTransport`, with no grant while the buyer
  list is empty. Versioning is on and encryption is SSE-S3; the console lists SSE-C as a blocked type. Requester Pays
  was off until runbook step 2 switched it on at 18:35 PST, at your request; a fresh load reads **Enabled**.
- **The function:** Node.js 24.x, `index.handler`.
- **The rule:** enabled on the default bus with the pattern `{"source": ["aws.agreement-marketplace"]}`, and two
  targets: the alert topic and the event log.
- **The alerts:** one email subscription, `trevor@trevorobeyinc.com`, confirmed at 18:27 PST at your go. After a fresh
  load the console lists it as **Confirmed**.

## Files

| File | What it is |
|---|---|
| [`decision-sheet.md`](decision-sheet.md) | Your open choices, in the order Partner Central asks for them |
| [`RUNBOOK.md`](RUNBOOK.md) | Your console steps: deploy, upload, create the product, test, go public, each new buyer, each revision, teardown |
| [`usage-instructions.md`](usage-instructions.md) | Text A for the product's usage instructions, and text B, the access email |
| [`data-handling.md`](data-handling.md) | The data-handling disclosure AWS requires |
| [`stack/registration.js`](stack/registration.js) | The registration page's code |
| [`stack/render-stack.js`](stack/render-stack.js) | Writes the template, with the code inlined |
| [`stack/trinc-daas-feed.json`](stack/trinc-daas-feed.json) | The template you upload. It's generated, so never edit it by hand |
| [`stack/test/`](stack/test/) | The tests |

To check the stack from any folder:

```bash
cd "/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations/03-platforms/aws-marketplace-daas/stack" && node --test && node render-stack.js --check
```

The second command confirms that the committed template equals a fresh render of `registration.js`.

## Sources

All on docs.aws.amazon.com, read on 2026-12-16:
- `marketplace/latest/userguide/`:
  - `daas-product-customer-setup.html`;
  - `saas-eventbridge-integration.html`;
  - `notifications-eventbridge.html`;
  - the other DaaS pages, listed in file memory `aws-data-exchange-end-of-support`.
- `marketplacemetering/latest/APIReference/API_ResolveCustomer.html`.
- `lambda/latest/dg/urls-auth.html`, `lambda/latest/dg/lambda-runtimes.html` and `lambda/latest/dg/lambda-nodejs.html`.
- The CloudFormation template reference (`AWSCloudFormation/latest/TemplateReference/`):
  - `aws-properties-lambda-function-code.html`;
  - `aws-resource-lambda-permission.html`;
  - `aws-resource-s3-bucket.html`;
  - `aws-attribute-deletionpolicy.html`.
- `AWSCloudFormation/latest/UserGuide/parameters-section-structure.html`.
