# DaaS decision sheet: the Trial Graveyard Feed on AWS Marketplace

> Your choices, in roughly the order Partner Central asks for them. Write your answer under each item. I never fill in
> a price: yours go into `OFFERINGS.md` first, and the listing follows it.
>
> **Already decided (2026-12-16):** Data as a Service, one stack (`trinc-daas-feed`), contract pricing, and one
> product with all 12 areas at one price.

1. **Price and durations.**
   - The single pricing dimension is the whole feed, all 12 areas. Which contract durations, and the price of each?
   - Your 2026-10-20 numbers are in `../../product-strategy/tier-ladder-DRAFT-2026-10-20.md`. That draft has two tiers,
     and the feed is one product now, so pick one number per duration or set new ones.
   - The duration rules in the ADX notes (1 to 36 months, up to five durations, USD, paid up front) were ADX's. Check
     DaaS's own rules in Partner Central's pricing step.
   - Answer:
2. **Auto-renew.**
   - The question: do contracts renew automatically?
   - For ADX this couldn't be changed once the offer existed. The DaaS pages read so far don't say, so check before you
     publish.
   - Answer:
3. **Free trial.** None, or 7 to 90 days.
   - Answer:
4. **Refund text.** The feed's draft, from `../../workspace/aws-marketplace-listing/trial-graveyard-feed/offers.md`:
   > Refunds are not provided except where required by law or the AWS Marketplace terms. If a revision contains a row
   > that does not match its ClinicalTrials.gov record as of the stated `as_of` date, email support@trevorobeyinc.com
   > within 30 days and we will publish a corrected revision.
   - The draft names `support@trevorobeyinc.com`, while the repo's contact address is `trevor@trevorobeyinc.com`. Keep
     support@ only if it exists and delivers to you.
   - Answer:
5. **Legal terms.**
   - The question: AWS's standard contract, if Partner Central offers one for DaaS, or terms of your own.
   - The earlier decision, AWS's standard Data Subscription Agreement, belonged to ADX.
   - The custom DSA (`../aws-data-exchange/data-subscription-agreement.md`) is still marked "do not publish until counsel
     has reviewed".
   - Answer:
6. **Countries.** Which countries the product is offered in.
   - Answer:
7. **The ADX buyer questions.**
   - ADX asked every subscriber a Country of Concern / Covered Person question under the DOJ data-security rule. The
     DaaS pages read so far don't mention it.
   - The feed holds no personal data, only trial-level registry records.
   - The question: should the registration form ask it anyway?
   - Answer:
8. **Registration records.**
   - The question: how long to keep a buyer's record (their AWS account id, license, agreement and contact details)
     after their agreement ends.
   - The same question covers AWS Marketplace's event notices. Today the stack keeps them without expiry, in the
     CloudWatch log group `/aws/events/trinc-daas-marketplace-events`. CloudWatch counts a retention period from
     each event's own date, not from the agreement's end.
   - `data-handling.md` states your answer.
   - Answer:
9. **The access-time promise.** The registration page tells buyers when their access arrives. The draft says "within
   one business day".
   - Answer:
10. **Updates.**
    - No refresh schedule is promised today, and the listing copy won't promise one unless you choose it.
    - The question: a monthly revision, or none promised.
    - Answer:
11. **What registration contacts may be used for.**
    - The registration page says the details are used only to set up access and to contact the buyer about their
      subscription.
    - `STATUS.md` once counted each registration as a lead for its step 5 (the outbound emails). That's only allowed
      if the page and `data-handling.md` say so.
    - The question: keep the narrow use, or also tell subscribers about related research services, with a way to opt
      out. Whichever you choose, the page's sentence and the disclosure must match it.
    - Answer:
