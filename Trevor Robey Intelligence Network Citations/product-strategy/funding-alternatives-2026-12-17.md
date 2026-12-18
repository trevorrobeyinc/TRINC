# Funding and credits beyond AWS Activate Portfolio and NSF SBIR/STTR

Researched on 2026-12-17 in a Desktop Claude Code session, at the operator's request. Every fact names its source
(the list is at the end). Program terms change, so re-read a program's own page before applying. This is research,
not legal or tax advice. It decides nothing: the open choices are under "Your decisions".

**What it assumes about the business** (from the repo):
- Trevor Robey Intelligence Network Citations LLC is a California LLC, pre-revenue, with one founder, in the greater
  Sacramento area.
- The founder is a Strayer University MBA student.
- The engine runs Claude Code (`claude -p`) under the founder's Claude Ultra plan.
- The Trial Graveyard Feed is sold as Data as a Service from the stack `trinc-daas-feed`, which costs under $1 a
  month.

Programs limited to founders of a particular identity are left out. Name one if it applies.

## The answer in five lines

1. **No credit program pays for your Claude usage under your two rules.** Google's and Microsoft's startup credits
   exclude Claude. Anthropic's startup credits work only on its API, and its cohort is full. AWS Activate pays for
   Claude only through Bedrock. With no Bedrock and no Anthropic API, credits would cover only the cloud bill around
   the engine, and that bill is the DaaS stack, under $1 a month.
2. **NSF SBIR asks for far less "open science" than it looked.**
   - For SBIR/STTR, NSF accepts a data plan that is one ticked box saying all project data is proprietary.
   - SBIR data is protected for at least 20 years.
   - The zero-embargo rule covers only peer-reviewed papers you choose to publish.
   - NSF takes no equity.
   - Your heads-up has the dates right (section 1).
3. **The pre-seed programs with no publishing strings all take equity.** YC, South Park Commons and PearX take
   about 7%. AI Grant invests on an uncapped SAFE. Each one needs a corporation, so the LLC would have to convert
   first.
4. **Programs with no equity and no strings exist, but they are small:**
   - Creative Destruction Lab: no equity, no fees, mentoring, no cash.
   - NVIDIA Inception: free, with partner credits and investor introductions.
   - Emergent Ventures: grants, but the application must not be written with AI.
   - Free regional help with an SBIR application.
5. **Staying only on Ultra works technically, but it is a gray area for a product, by Anthropic's own pages.** The
   setup Anthropic documents for products, without a new bill, is the $200 a month of API credits your Ultra plan
   already includes. That is the Anthropic API, though (section 5).

## 1. NSF SBIR/STTR, checked (the baseline)

| Question | Answer | Source |
|---|---|---|
| Is it open? | Yes. The programs lapsed after 2025-09-30. P.L. 119-83, signed on 2026-04-13, reauthorized them through 2031-09-30. | SBA release 26-43; CRS IN12705 |
| How much? | Under NSF 26-510, Phase I gives up to $305,000 over 6 to 18 months, and Phase II up to $1,250,000 over two years. | third-party summaries of 26-510: confirm in the solicitation |
| How do you start? | With a Project Pitch. A full proposal needs the program officer's emailed invitation. The next full-proposal window after 2026-11-04 is 2027-03-04. | NSF proposal instructions; window dates from third-party summaries |
| Equity and IP | NSF takes no equity, and you keep your IP. SBIR/STTR data, proposals included, is protected from disclosure for at least 20 years, provided you mark it. | seedfund.nsf.gov |
| Data plan (DMSP) | You fill it in on Research.gov. For SBIR/STTR, NSF's instructions say a ticked "a detailed plan is not needed" is acceptable and sufficient, justified with "All data generated in this NSF SBIR/STTR project is considered proprietary." | NSF proposal instructions |
| Publishing | No rule found requires you to publish. A paper you do publish from an award made on or after 2026-01-22 goes into NSF-PAR at publication, with no embargo. | university guides to PAPPG 24-1 Supplement 2 |

**Your heads-up, checked:**
- **The zero embargo for awards from 2026-01-22:** confirmed.
- **The Research.gov DMSP tool for proposals from 2026-04-27:** confirmed.
- **Sharing software and other outputs unless the DMSP justifies a limit:** this matches NSF's DMSP guidance. For
  SBIR, the proprietary box above is that justification.

No rule sets a publishing period. Phase I itself is 6 to 18 months of research and development.

One edge is still open. A House FY2027 appropriations report reportedly asks NSF to pause new public-access steps.
That is report language, not law, and NSF has not withdrawn the policy.

**Two eligibility points to check against your own situation** (SBIR's usual rules, not re-read today):
- The company must be a US for-profit small business, majority-owned by US citizens or permanent residents.
- At award, the principal investigator must be employed more than half time by the company. ARPA-H's SBIR page
  states this rule.

**SBIR also brings you buyers.** A Phase I award can pay up to $6,500 for outside technical assistance (TABA). That
is why the founder segment exists (`01-brand-system/founder-lane-2026-07-29.md`).

## 2. Credit programs, and what they pay for

| Program | Credits | How you qualify | Pays for Claude? | Worth it for TRINC |
|---|---|---|---|---|
| AWS Activate Founders | $1,000 to start, up to $5,000 for some | Self-funded, and you apply directly. AWS also asks for: pre-Series B, under 10 years old, a paid-plan AWS account, and a website or company profile. | Only through Bedrock: third-party Bedrock models have counted since May 2026 | Low: your AWS bill is the DaaS stack |
| AWS Activate Portfolio | up to $200,000 | An Org ID from an Activate Provider, which is an accelerator, an angel investor or a VC firm | Bedrock only, as above | Low without Bedrock, but a useful signal |
| Google for Startups Cloud | Start tier: $2,000. Scale and AI tiers: up to $350,000 over two years. | Start: founded within 2 years, a working MVP, and plans to raise. Scale: verified pre-seed to Series A venture funding (grants and loans don't count). The AI tier expects Gemini in the product. | No: Google bills third-party models such as Claude directly | Low |
| Microsoft for Startups | $5,000 after business verification, up to $150,000 over time | Early-stage software startups | No: Microsoft lists Anthropic's models as not covered, and Claude bills through its Marketplace | Low |
| NVIDIA Inception | Partner cloud credits (amounts not stated), GPU pricing, introductions through its VC Alliance | Free and no equity. You need to be incorporated, with a working website, under 10 years old, and a pitch deck. Consulting firms are excluded. | No Claude credits | Medium: free, and it opens investor doors. Describe TRINC by its engine and its data feed, because Inception excludes consulting firms. |
| Anthropic's Claude for Startups | Partner perks up to $45,000, plus up to $100,000 more in API credits through a partner VC | The cohort is full, and no applications are open | Yes, but only on the first-party API | Not now, and it is the Anthropic API |
| Your Ultra plan's own API credits | $200 a month | Claimed on claude.ai (section 5) | Yes, for the API and the Agent SDK, but not Claude Code | The closest fit (section 5) |

**About the Org ID.**
- AWS issues the Portfolio tier only with an Org ID from your Activate Provider.
- NVIDIA's 2024 announcement offered Inception members Activate credits up to $100,000. In November 2026, though,
  members reported that AWS declined their Portfolio applications because NVIDIA had not confirmed them. Don't count
  on that route.
- PearX and South Park Commons list AWS credits among their perks. Whether either issues an Org ID is not confirmed,
  so ask on acceptance.
- Google has no Org ID. Its Scale tier asks for investor verification instead.

## 3. Pre-seed programs that also bring credits

These programs bring both money and credits. None of them sets publishing terms, and every one that pays cash takes
equity.

| Program | Money and terms | Credits it lists | Must you be a corporation? | When and where | Publishing strings |
|---|---|---|---|---|---|
| Y Combinator | $500,000: $125,000 for 7% on a post-money SAFE, plus $375,000 on an uncapped SAFE with MFN | not checked | Yes: a US, Canadian, Cayman or Singapore corporation | not checked | none found |
| AI Grant | $250,000 on an uncapped, no-discount MFN SAFE | $350,000 from Azure (which won't pay for Claude), $30,000 from Anthropic, and others | Yes: Delaware only | Batch 4 is closed and the next isn't announced. Solo founders are accepted. | none found |
| South Park Commons Founder Fellowship | $400,000 for 7% on a standard SAFE, plus $600,000 guaranteed in your next round | up to $1M in credits and perks (Anthropic, OpenAI, AWS) | A SAFE needs a corporation | An 8-week in-person bootcamp in San Francisco, New York or Bangalore. The fall 2026 deadline (2026-08-02) has passed. Solo founders are accepted, and recent fellows include biotech companies. | none found |
| PearX | $500,000 to $2M, aiming at 7% | $4.5M in credits and deals (Microsoft, AWS, OpenAI) | Equity, so yes | 12 weeks, and you must relocate to the SF Bay Area for them. Applications are open year-round, for cohorts in January to April and July to October. Solo founders are welcome. | none found |
| Creative Destruction Lab, Computational Health (Seattle) | No money. No equity and no fees, across CDL (not confirmed for Seattle). | none listed | No | The application page says 2026/27 closed on 2026-07-24, and the next cycle isn't announced. The stream covers computational biology and health data tools. | none found |

**Not a fit, or not checked:**
- Nucleate's Activator needs a PI's approval and academic research to spin out.
- Dorm Room Fund backs founders still in school or just out. It doesn't say whether an online MBA counts.
- Techstars lists healthcare accelerators (AI Health Baltimore, Northwestern Medicine, Permanente Medicine
  Mid-Atlantic), but its page gives no terms.

**The corporation question comes first.** YC and AI Grant invest only in corporations, and a SAFE is a corporate
instrument. Converting the LLC changes three things:
- the legal entity that every customer-facing disclosure names;
- the AWS seller account's legal name (its change request is already drafted);
- the tax filings.

Take that decision with a lawyer and a CPA before any equity application.

## 4. Grants and fellowships, set against NSF SBIR

| Program | Money | Equity | Publishing or sharing strings | Fit | Next step |
|---|---|---|---|---|---|
| NSF SBIR/STTR | up to $305,000 (Phase I) | none | The data plan can say "all proprietary", and only papers you publish go public | High, if you pitch an open technical problem rather than the finished engine | A Project Pitch |
| NIH SBIR/STTR | SBA's Phase I guideline: $323,090 (SBIR.gov, April 2026, per the founder-lane doc) | none | A data-sharing plan is required, but SBIR recipients may withhold data for 20 years | High: it's biomedical | Read the NIH SEED office's guidance |
| ARPA-H | SBIR/STTR topics and Other Transaction agreements | none | IP and reporting are negotiated for each agreement | Medium: driven by topics | Watch the open opportunities |
| BARDA DRIVe EZ-BAA | under $750,000 a project | none | not checked | Low: it funds medical countermeasures, and its areas open and close by amendment | Check the current areas |
| Emergent Ventures | not stated | not stated | none stated | Medium: no strings, but small | Apply in your own words: it rejects applications that use AI for more than proofreading |

**Regional help with an SBIR application** (free or low-cost advising; fees not confirmed):
- NorCal SBDC's Tech Futures Group runs SBIR/STTR sessions.
- UC Davis's SBDCtech Venture Catalyst serves tech startups in the Sacramento metro area and north, including with
  SBIR/STTR proposals.

**Strayer:** I found no startup program, fund, competition or credit partner. Ask Strayer's career services to be
sure.

## 5. Can the engine stay only on your Ultra plan?

**What it does now.** Each role call is `claude -p` under your Ultra sign-in, so the Consumer Terms govern it. Team,
Enterprise and API use fall under the Commercial Terms.

**What Anthropic's pages say** (paraphrased; the links are below):
- **Claude Code's legal page:**
  - Subscription sign-in is meant for ordinary use of Claude Code and Anthropic's own apps.
  - Anyone building a product or service on Claude, Agent SDK included, should use API keys from the Console or a
    supported cloud provider.
  - Plan limits assume ordinary, individual use.
  - Anthropic can enforce these rules without notice.
- **The Consumer Terms** (effective 2025-10-08):
  - They bar automated access except through an API key or where Anthropic explicitly permits it.
  - They let Anthropic train on your content unless you opt out in settings.

**My read.**
- The engine is not what the pages forbid outright, which is offering Claude sign-in to your users or routing other
  people's requests through your plan. It is you running Claude Code on your own machine.
- But it is a scripted pipeline whose outputs you sell. That is nearer "building a product" than "ordinary,
  individual use".
- So it is a gray area, not a clear breach. The cost of being wrong is an account action that stops the engine with
  no notice.
- An investor's diligence will ask the same question.
- The legal page invites questions about permitted sign-in methods through Anthropic's sales contact, and a written
  answer would settle it.

Separately, a paying client's question goes into a consumer account, so check that "Help improve Claude" is off. That
setting is yours, and I didn't touch it.

| Option | Extra cost | Terms | What changes in the engine | Trade-off |
|---|---|---|---|---|
| A. Stay on Ultra as it is | none | Consumer | nothing | The gray area above, and no credits apply |
| B. Use the Ultra plan's own API credits | none, up to $200 a month | Commercial, plus Anthropic's credit-program terms (not read) | Role calls move from `claude-code` to the existing `anthropic` provider in `trinc-bridge/core/llm-adapter.js`, with an API credential | It is the Anthropic API. The credits expire monthly, and when they run out, calls stop rather than bill you. |
| C. Claude on Google Cloud's Agent Platform (Vertex AI) or Microsoft Foundry | pay as you go | each cloud's | Claude Code supports both, so `claude -p` could stay, with the provider's settings passed into the role calls' environment | Real money: neither cloud's startup credits cover Claude |
| D. A Team plan | 2 seats at least | Commercial | nothing | Its sign-in is still meant for ordinary use, so it doesn't settle the product question |

**Option B in detail.**
- **Claiming:** on claude.ai, go to Settings → Billing → API credits and link one Console organization. You must have
  been on the plan for 7 days. The link is permanent unless support changes it.
- **Linking:** it moves that organization up to at least the API's Start usage tier.
- **The credits:** $200 arrives each billing cycle and expires at its end. It covers the API, Managed Agents, the
  Agent SDK and the Console playground, but not Claude Code or any cloud platform.
- **Billing:** no payment method is needed, and nothing is charged to your Ultra plan.

**Is $200 enough?** This is my estimate, not a measurement. The engine's own planning figure is 7 to 11 million tokens
a month at its busiest pace (the engine's `CLAUDE.md`). At Opus 4.8's list rates ($5 a million tokens in, $25 out),
with a fifth of it output, that comes to about $100. So $200 likely covers today's volume. Time one real run before
relying on it.

"Claude Platform on AWS" and "Claude Models on Google Cloud (Anthropic managed)" are run by Anthropic, so they count
as the Anthropic API too.

## Your decisions

1. **The engine's route: A, B or C.** I recommend B: it costs nothing beyond Ultra, and it is the setup Anthropic
   documents for products. Choose A if "no Anthropic API" is firm.
2. **Whether to convert the LLC to a corporation.** That decision gates every equity program.
3. **Which applications to start.** My order:
   1. NVIDIA Inception and the regional SBIR advisors now, since both are free.
   2. An NSF Project Pitch for the 2027-03-04 window.
   3. The equity programs, only after the entity decision.

## Not checked

- YC's perks and batch dates.
- Techstars' standard terms.
- MassChallenge, Google for Startups Accelerator, IndieBio, Antler, Entrepreneur First, Rough Draft Ventures and
  Contrary.
- The text of NSF 26-510 itself. Its amounts and dates here come from third-party summaries.
- Whether PearX or South Park Commons issue Activate Org IDs.
- Anthropic's credit-program terms (`anthropic.com/legal/credit-terms`).

## Sources (read on 2026-12-17)

- **Anthropic:**
  - [API credits for Max, Ultra and Team](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers)
  - [Claude Code legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)
  - [Claude Code deployment options](https://code.claude.com/docs/en/third-party-integrations)
  - [Consumer Terms](https://www.anthropic.com/legal/consumer-terms)
  - [Plans and pricing](https://claude.com/pricing)
  - [Claude for Startups](https://claude.com/programs/startups)
- **AWS:**
  - [Activate credits](https://aws.amazon.com/startups/credits)
  - [Activate credits for third-party Bedrock models](https://aws.amazon.com/blogs/startups/aws-activate-credits-now-accepted-for-third-party-models-on-amazon-bedrock)
  - [Activate terms](https://aws.amazon.com/activate/terms)
  - [NVIDIA and AWS (2024)](https://aws.amazon.com/blogs/startups/accelerating-startup-growth-how-nvidia-and-aws-are-collaborating-to-grow-ai-startups)
  - [Inception members' Org ID reports](https://forums.developer.nvidia.com/t/nvidia-inception-x-aws-activate-four-months-in-still-no-answer-on-the-org-id-tier-mapping-question/371135)
- **Google:**
  - [Google for Startups Cloud Program](https://cloud.google.com/startup)
  - [AI tier](https://cloud.google.com/startup/ai)
- **Microsoft:**
  - [Microsoft for Startups](https://www.microsoft.com/en-us/startups)
  - [Using Azure credits](https://learn.microsoft.com/en-us/startups/benefits/use-azure-credits)
- **NVIDIA:** [Inception](https://www.nvidia.com/en-us/startups/)
- **Accelerators:**
  - [YC deal](https://www.ycombinator.com/deal)
  - [AI Grant](https://aigrant.com)
  - [SPC Founder Fellowship](https://www.southparkcommons.com/news/f26-founder-fellowship)
  - [PearX](https://pear.vc/pearx/)
  - [CDL](https://creativedestructionlab.com/)
  - [CDL Computational Health](https://creativedestructionlab.com/streams/health/computational-health/)
  - [CDL applications](https://creativedestructionlab.com/application-triage/)
  - [Techstars accelerators](https://www.techstars.com/accelerators)
  - [Nucleate](https://nucleate.org/)
  - [Dorm Room Fund](https://dormroomfund.com/)
- **Grants:**
  - [NSF Seed Fund](https://seedfund.nsf.gov/)
  - [NSF SBIR proposal instructions](https://seedfund.nsf.gov/solicitation-proposal/)
  - [SBA release 26-43](https://www.sba.gov/article/2026/04/13/administrator-loeffler-applauds-sbir-sttr-reauthorization)
  - [CRS IN12705](https://www.everycrsreport.com/reports/IN12705.html)
  - [a summary of NSF 26-510](https://grantedai.com/blog/nsf-sbir-sttr-nsf-26-510-july-27-deadline-305k-phase-i-instrumentation-pilot-startup-strategy-2026)
  - [UMaine on PAPPG 24-1 Supplement 2](https://umaine.edu/ora/2026/02/10/update-national-science-foundation-policy-update-nsf-pappg-24-1-supplement-2-effective-january-22-2026/)
  - [Colorado State's NSF public-access guide](https://libguides.colostate.edu/federal-public-access-policies/NSF-Policy)
  - [CASRAI on NSF-PAR](https://casrai.org/guides/nsf-public-access-repository-nsf-par)
  - [NSF DMSP guidance](https://www.nsf.gov/node/116156)
  - [NIH DMS overview](https://grants.nih.gov/node/1212)
  - [ARPA-H for small businesses](https://arpa-h.gov/explore-funding/sbir)
  - [BARDA DRIVe EZ-BAA](https://sam.gov/opp/3ef565b8ed8e4e4b873a88f9be1fc335/view)
  - [Emergent Ventures](https://www.mercatus.org/emergent-ventures)
- **Regional:**
  - [NorCal SBDC Tech Futures Group SBIR session](https://www.sba.gov/event/71709)
  - [UC Davis SBDCtech Venture Catalyst](https://itc.ucdavis.edu/?p=3760)
- **Repo:**
  - `01-brand-system/founder-lane-2026-07-29.md` (TABA and the SBA guideline)
  - `trinc-bridge/core/llm-adapter.js` (the providers)
  - the engine's `CLAUDE.md` (the token baseline)
