# Runbook: the DaaS stack and the listing

> Every step here is yours, in the AWS console, signed in with AdministratorAccess through your IAM Identity Center
> start page (`../aws-data-exchange/account-access.md`). My own AWS access is read-only. When you ask, I do a step in
> Claude in Chrome after you've signed in, as with step 1 on 2026-12-16; each step still needs your OK.
>
> **Work in US East (N. Virginia), us-east-1.** AWS Marketplace sends its events there, and the stack is built for
> it. Console labels below are as AWS documents them; the live console can word them slightly differently.
>
> Re-read after a fresh page load before you trust a save: a closing dialog or a toast isn't proof.

## The order

1. [Deploy the stack](#1-deploy-the-stack).
2. [Switch on Requester Pays](#2-switch-on-requester-pays).
3. [Upload the feed](#3-upload-the-feed).
4. [Create the product, then set ProductCode](#4-create-the-product-then-set-productcode).
5. [Test with a second AWS account](#5-test-with-a-second-aws-account).
6. [Go public](#6-go-public).

After launch: [each new buyer](#each-new-buyer), [when an agreement ends](#when-an-agreement-ends),
[each revision of the feed](#each-revision-of-the-feed), [reading the alert emails](#reading-the-alert-emails),
[when something fails](#when-something-fails), [changing the stack](#changing-the-stack),
[teardown](#teardown).

## 1. Deploy the stack

> **Done on 2026-12-16** (CREATE_COMPLETE at 18:14 PST; the alert email confirmed at 18:27 PST). The outputs and the
> read-only checks are in `README.md`, under
> "Live". The steps stay here for a fresh deploy after a teardown.

The file to upload:
`/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations/03-platforms/aws-marketplace-daas/stack/trinc-daas-feed.json`

1. Open CloudFormation in us-east-1. Choose **Create stack**, then **With new resources (standard)**.
2. Choose **Choose an existing template**, then **Upload a template file**, choose the file above, and choose
   **Next**.
   - The console keeps the uploaded file in an S3 bucket it makes itself, named `cf-templates-…-us-east-1`. That's
     normal, and the bucket holds only templates.
3. **Stack name:** `trinc-daas-feed`.
4. **Parameters:**

   | Parameter | Value |
   |---|---|
   | Alert email | `trevor@trevorobeyinc.com` |
   | Product code | leave empty |
   | Buyer AWS account IDs | leave empty |
   | Reserved concurrency | `0` |

5. Choose **Next**, and leave the stack options at their defaults: rollback on, "Use deletion policy", validations on,
   express mode off. At the bottom of that page, under **Capabilities**, tick **I acknowledge that AWS CloudFormation
   might create IAM resources.** Choose **Next** again.
   - On 2026-12-16 the console asked for this on Step 3 (Configure stack options), not on the review page.
6. On the review page, check the stack name and the four parameters, and choose **Submit**.
7. Wait for **CREATE_COMPLETE**, which takes a few minutes.
   - If it fails, the **Events** tab names the first resource that failed and why. The stack rolls itself back and
     leaves nothing behind, so you can create it again once I've fixed the template. Send me the status reason.
8. AWS emails the alert address **AWS Notification - Subscription Confirmation**. Choose **Confirm subscription** in it.
   The link opens an AWS page that asks for one more click, on its **Confirm Subscription** button. Until you choose it,
   no alert arrives.
   - AWS puts an unsubscribe link at the foot of every alert email, and using it ends the subscription. If the alerts
     ever go quiet, check that the topic's subscription still reads **Confirmed**.
9. On the stack's **Outputs** tab, copy **RegistrationPageUrl** and **FeedBucketName**, and tell me. I then check the
   stack read-only (below).

**What I check, read-only:**
- the stack's 15 resources;
- Block Public Access on all four counts, versioning and encryption on the bucket;
- the function on Node.js 24 behind a URL;
- the rule enabled with two targets;
- the email subscription confirmed.

The registration URL should show "Registration for the Trial Graveyard Feed" in a browser. A registration posted to it
is refused with "not open yet" until step 4 sets the product code.

## 2. Switch on Requester Pays

> **Done on 2026-12-16** (switched on at 18:35 PST; a fresh load of the Properties tab reads **Enabled**). The steps
> stay here for a fresh deploy after a teardown.

CloudFormation can't set it, so this is a one-time console step. It makes each buyer's own AWS account pay for
the downloads it makes.

1. Open S3, then **Buckets**, then `trinc-daas-feed-833390816446`.
2. On the **Properties** tab, find **Requester pays** and choose **Edit**.
3. Choose **Enable**, then **Save changes**.
4. Reload the page and check that it reads **Enabled**.

## 3. Upload the feed

Wait for the Feed v1.1 session to finish. Its handoff names the staged build to upload and its `as_of` date. Upload
nothing from `workspace/aws-marketplace-listing/trial-graveyard-feed/data/`: that's the 2026-07-30 build.

The bucket's layout:

| Prefix | What it holds |
|---|---|
| `current/` | The latest revision, which buyers read: one folder per area, with the feed's README and NOTICE at the top. |
| `revisions/<as_of>/` | Every revision you publish, under its `as_of` date (`YYYY-MM-DD`), laid out the same way. |

1. Open the bucket and choose **Create folder**. Name it `revisions`, open it, and create a folder named for the
   `as_of` date. Open that folder.
2. Choose **Upload**, drag in the build's area folders and its top-level files, and choose **Upload**.
3. Go back to the bucket's top, create the folder `current`, open it, and upload the same files and folders again.
4. Open a few files in `current/` to check that the layout matches the table above.

## 4. Create the product, then set ProductCode

1. In AWS Partner Central, choose **Products**, then **Create product**, then **Data**, then **Data as a Service**.
2. **Product details:** paste from the feed's v1.1 `product-description.md`.
3. **Fulfillment:**
   - the fulfillment URL is **RegistrationPageUrl** from step 1;
   - the usage instructions are text A of `usage-instructions.md`;
   - the data-handling disclosure is `data-handling.md`.
4. **Pricing:**
   - contract pricing, with one dimension: the whole feed, all 12 areas;
   - AWS's test price, $0.001, while the product is Limited;
   - your durations, refund text, legal terms and countries from `decision-sheet.md`.
5. The product starts out Limited, visible only to the accounts you allowlist.
6. Copy the **product code** shown on the product's page.
7. In CloudFormation, set it on the stack:
   1. Choose `trinc-daas-feed`, then **Update**.
   2. Choose **Make a direct update**, then **Use existing template**.
   3. Set **Product code**, and choose **Next** twice.
   4. Tick the IAM box, then choose **Submit**.
   5. Wait for **UPDATE_COMPLETE**.

If the code is wrong, the first registration is refused and you get an email titled "DaaS registration refused:
product code mismatch" that names the code AWS sent. Set that code and update the stack again.

## 5. Test with a second AWS account

AWS requires a test buyer that isn't the seller account. Use the second account from your track (item 5 of the
plan), and do the buyer's side signed in to that account.

1. **Allowlist it.** In Partner Central, open the product, choose **Request changes**, then **Update allowlist**, and
   add the test account's 12-digit ID.
2. **Subscribe.** Signed in to the test account, find the product in AWS Marketplace, subscribe at the test price, and
   choose **Set up your account**.
3. **Register.** The registration page shows the contact form. Send it, and expect the "Thank you" page.
4. **Check the emails** at the alert address:
   - "DaaS registration: new buyer *test account*";
   - "DaaS contact details: *test account*";
   - two EventBridge emails, titled "AWS Notification Message", whose `detail-type` is **Purchase Agreement Created -
     Proposer** and **License Updated - Manufacturer**.
5. **Grant access** as in [each new buyer](#each-new-buyer).
6. **Read the feed** from the test account. Open CloudShell there and run text A's `aws s3 ls` and `aws s3 sync`
   commands. Expect the files to download.
7. **End the test agreement.**
   - The way to do it is either the test account's **Manage subscriptions** page in AWS Marketplace, or a cancellation
     request from your side on the agreement in the AWS Marketplace Management Portal.
   - Then expect **Purchase Agreement Ended - Proposer** and **License Deprovisioned - Manufacturer**.
8. **Remove access** as in [when an agreement ends](#when-an-agreement-ends). The same `aws s3 sync` from the test
   account must now fail with `AccessDenied`.

The test has passed when every one of these happened. Tell me what arrived, and I'll check the stack's side
read-only.

## 6. Go public

Only when all of these hold:
- step 5 passed;
- the v1.1 data is in `current/` and `revisions/<as_of>/`;
- the AWS payout goes to the business bank account, not Varo;
- the seller bio is corrected;
- your price is in `OFFERINGS.md`, and the public offer carries it;
- the open items in `decision-sheet.md` are answered, and the texts and the registration page reflect them. A change
  to the page is a stack update ([changing the stack](#changing-the-stack));
- `trinc-business:brand-check` passes on every text a buyer sees.

Then, in Partner Central, open the product, choose **Request changes**, then **Update visibility**, and choose
**Public**. AWS's Seller Operations team reviews it and emails the outcome.

## Each new buyer

1. **Wait for both signals,** in either order:
   - **From the registration page:** "DaaS registration: new buyer *account*". The contact details follow in a second
     email if the buyer sends the form.
   - **From EventBridge:** an "AWS Notification Message" whose `detail-type` is **License Updated - Manufacturer**.
     Its `detail.acceptor.accountId` is the buyer's account, and its `detail.license.arn` is the license. Both match
     the registration email.

   AWS's rule is access only after License Updated. If it arrives before the buyer registers, keep the email and grant
   access once the account shows up.
2. **Grant access.**
   1. In CloudFormation, choose `trinc-daas-feed`, then **Update**, **Make a direct update** and **Use existing
      template**.
   2. Add the account to **Buyer AWS account IDs**, separated by commas: `111122223333,444455556666`.
   3. Choose **Next** twice, tick the IAM box, and choose **Submit**.
   4. Wait for **UPDATE_COMPLETE**.
3. **Email the buyer** text B of `usage-instructions.md`, at the work email from the contact-details email. If no form
   came, the listing's usage instructions (text A) still tell them how to read the bucket.
4. **Log it** in `12-pipeline-tracking/` as a signed deal.

## When an agreement ends

- The signals are an email whose `detail-type` is **Purchase Agreement Ended - Proposer** or **License Deprovisioned
  - Manufacturer**. Its `detail.acceptor.accountId` names the buyer.
- Update the stack as above, removing that account from **Buyer AWS account IDs**. If it was the only one, leave the
  field empty.
- Keep the registration record for as long as `data-handling.md` says (decision sheet, item 8).

Three related emails:
- **A renewal** is a new **Purchase Agreement Created - Proposer** with `"intent": "RENEW"`. The account stays.
- **Purchase Agreement Advisory Issued - Manufacturer** means AWS found a problem with the buyer's account, such as
  closure, compromise or fraud. Whether to remove access until **Advisory Resolved** arrives is your call.
- **Purchase Agreement Ending - Proposer** and **Renewal Upcoming - Proposer** are notices. They need no action.

## Each revision of the feed

1. The feed session stages the new build and names its `as_of` date.
2. Upload it into `revisions/<as_of>/` first, as in step 3.
3. Then upload it over `current/`.
   - Files with the same name are replaced, and versioning keeps the old copies.
   - If the new build drops or renames a file, delete the old one from `current/`, so no buyer reads a stale file.
4. Email buyers about the revision only if you promise updates (decision sheet, item 10).

## Reading the alert emails

There are two kinds.

**From the registration page.** The subjects start with "DaaS":

| Subject | Meaning |
|---|---|
| DaaS registration: new buyer *account* | A first registration. Wait for License Updated, then grant. |
| DaaS registration: new agreement *account* | An account already on file came back under a new agreement. Check its License Updated. |
| DaaS registration: repeat visit *account* | The same license again. Nothing to do. |
| DaaS contact details: *account* | The buyer sent the form. The email holds their name, work email, company and use case. |
| DaaS registration refused: product code mismatch | Step 4's product code is wrong or unset. The email names the code AWS sent. |
| DaaS registration page error | Something failed unexpectedly. See [when something fails](#when-something-fails). |

**From EventBridge.** The subject is "AWS Notification Message", and the body is the event's JSON. The fields to read:
- `detail-type`: what happened;
- `detail.acceptor.accountId`: the buyer's AWS account;
- `detail.agreement.id`, and on agreement events `detail.agreement.intent` and `detail.agreement.status`;
- `detail.license.arn` and `detail.product.code`, on license events.

Every event is also kept, without expiry, in the CloudWatch log group `/aws/events/trinc-daas-marketplace-events`.

## When something fails

- **"DaaS registration page error".** Open CloudWatch, then **Log groups**, `/aws/lambda/trinc-daas-registration`
  and the latest stream. Find the JSON line whose `event` is `resolve_failed`, `resolve_incomplete` or
  `unhandled_error`, and send me its `error` value. The log never holds a token or contact details, so it's safe to
  share with me.
- **A buyer says the page failed.** Check the same log at the time they give. An `ExpiredTokenException` means they
  reloaded the page or came back after four hours. Choosing **Set up your account** again gives them a new link.
- **No alerts at all.** In SNS, open **Topics**, then `trinc-daas-alerts`, then **Subscriptions**, and check that the
  email reads **Confirmed**.
- **The URL answers 403 Forbidden to everything.** A public function URL needs two permissions, and the stack's
  **Resources** tab must list `RegistrationUrlPermission` and `RegistrationInvokePermission`. Tell me what it shows.
- **A stack update fails with "Invalid principal in policy".** An entry in **Buyer AWS account IDs** isn't a real
  account, or the list has an empty entry (two commas in a row). The update rolls itself back. Fix the list and
  update again.

## Changing the stack

I change `stack/registration.js` or `stack/render-stack.js`, re-render the template, run the tests and commit. Then
you update the stack:
1. In CloudFormation, choose `trinc-daas-feed`, then **Update**, **Make a direct update** and **Replace existing
   template**.
2. Upload the new `stack/trinc-daas-feed.json`, and keep every parameter's current value.
3. Choose **Next** twice, tick the IAM box, and choose **Submit**.

## Teardown

1. In Partner Central, restrict or remove the listing first. Existing agreements still need their access until they
   end.
2. In CloudFormation, delete `trinc-daas-feed`. The function, its URL, the role, the topic, the rule, the bucket
   policy and the page's log go with it.
   - Every buyer loses access at once, because the bucket policy is gone.
3. Three resources are kept on purpose: the bucket and its data, the registration table, and the event log.
   - Delete them by hand, and only after the retention period in `data-handling.md`.
   - Empty the bucket first. It's versioned, so the S3 console's **Empty** button removes every version.
