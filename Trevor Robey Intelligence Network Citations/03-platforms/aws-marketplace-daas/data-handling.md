# Data-handling disclosure: the Trial Graveyard Feed on AWS Marketplace

> A draft of the data-handling disclosure AWS requires of a Data as a Service product (`RUNBOOK.md`, step 4).
>
> It waits on two decision-sheet items, each marked where it applies:
> - item 8, how long registration records are kept;
> - item 11, whether contact details are used for anything beyond the subscription.
>
> Run `trinc-business:brand-check` on the final text before it goes into Partner Central.

---

**The data in the product.**
- The Trial Graveyard Feed is built from ClinicalTrials.gov, the public registry of clinical studies run by the U.S.
  National Library of Medicine.
- Each record describes a registered study, using fields the registry publishes.
- The feed holds no information about trial participants and no personal health information.
- Where it names a study's sponsor, it uses the name the registry publishes. For some studies that is an individual
  investigator.

**What registration collects.**
- When you choose **Set up your account**, AWS Marketplace gives us your AWS account ID and your subscription's
  license, agreement and product identifiers. We note when you registered and how many times.
- On the registration form you give us your name, work email and company, and, if you choose, how you plan to use the
  data.

**Why we collect it.** To give your AWS account access to the feed, and to contact you about your subscription.
*[Item 11: if the wider use is chosen, add: "We may also tell you about related research services from Trevor Robey,
INC. You can ask us to stop at any time." The registration page's own sentence then changes to match.]*

**Where it is kept.**
- In our own AWS account, in US East (N. Virginia), in an Amazon DynamoDB table that is encrypted at rest.
- In our business email (Google Workspace), which receives a notice of each registration.

We don't sell it, and we don't share it with anyone beyond those two services, which hold it for us.

**For how long.** *[Item 8: the retention period after your agreement ends.]*

**The registration page's own log.** To operate the page, we keep a log for one year. It records each request's
outcome and the AWS account ID involved, and it never holds your contact details or your registration token.

**Our record of your agreement.** AWS Marketplace notifies us when your agreement starts, changes, renews or ends.
Each notice carries your AWS account ID and the identifiers of your agreement, license and offer. We keep these
notices as our business record, in our AWS account and in our business email. *[Item 8: how long.]*

**Your access to the data.** Access follows your AWS Marketplace agreement. We grant it after AWS Marketplace
confirms your license, and we remove it when the agreement ends.

**Questions, corrections and deletion.** Email trevor@trevorobeyinc.com to see, correct or delete your registration
details. Deleting them doesn't change your subscription.

Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited
liability company.
