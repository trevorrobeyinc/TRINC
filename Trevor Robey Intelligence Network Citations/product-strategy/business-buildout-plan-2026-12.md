# Business build-out plan: app, website, design, then AWS

> **Approved by the operator on 2026-12-16** in the Desktop Claude Code session that wrote it. "You" is the
> operator and "I" is Claude. Paths are relative to the `Trevor Robey Intelligence Network Citations/` folder
> unless they start with `/` or `~`. Progress goes on the continuity board, not here; this file changes only
> when the plan does. Prices and offers still come only from `OFFERINGS.md`, and the money plan in the root
> `STATUS.md` still holds.

> **Re-ordered later on 2026-12-16.** AWS Data Exchange is closing, so you put the AWS work first, as Data as a
> Service (DaaS) on AWS Marketplace, and paused Phases 1 to 3. They're paused, not cancelled. The DaaS plan, runbook
> and decision sheet are in [`03-platforms/aws-marketplace-daas/`](../03-platforms/aws-marketplace-daas/README.md).

> **Phase 2 restarted the same day.** You restarted the website work alongside the DaaS work. Phases 1 and 3
> stay paused.

> **Phase 2 done, and Phase 3 restarted, late on 2026-12-16.** Phase 2 was deployed and merged into main as
> `9bf82d7e`, which you pushed. You then restarted Phase 3, re-scoped for Data as a Service: "merge it into main
> and then follow the original parent's plan with the last phase in the design session idk if that ever started.
> that's only if phase 2 is done and obviously phase 3 needs to match the SaaS migration since AWS data exchange
> is shutting down". Phase 1 stays paused.

> **Phase 3 done on 2026-12-17.** You reviewed the four pieces in claude.ai, and they're merged into main, with the
> review's fixes as `5e4a5ce8`. Phase 1 stays paused, and Phase 4 carries on.

## The phases

| Phase | What | State |
|---|---|---|
| 1 | An app made with Claude's app tool | **Paused** (2026-12-16). Brainstormed; your pick waits. |
| 2 | The website, trevorobeyinc.com | **Done** (2026-12-16): deployed, merged into main as `9bf82d7e` and pushed. |
| 3 | Design: a design system, sales collateral, a pitch deck, AWS and social visuals | **Done** (2026-12-17): you reviewed it in claude.ai, and it is merged into main, with the review's fixes as `5e4a5ce8`. |
| 4 | AWS: the Trial Graveyard Feed on AWS Marketplace as Data as a Service | **First** (2026-12-16). Plan: [`03-platforms/aws-marketplace-daas/`](../03-platforms/aws-marketplace-daas/README.md). |

Your answers (2026-12-16):
- **Phase 1:** "we need to brainstorm this more. don't do anything yet for this."
- **Phase 2:** trevorobeyinc.com, not a new site inside Claude.
- **Phase 3:** all four pieces.
- **Sessions:** each phase runs in its own session, and Claude starts it. Phase 2 starts now. The app
  brainstorm happens whenever you're ready. Phase 3 follows Phase 2.

Where things stood on 2026-12-16:
- Revenue was $0.
- The EIN arrived 2026-12-13. The business bank account is next.
- The site (home, `/founder`, `/intake`) was revamped and deployed on 2026-12-13. The repo's three pages
  matched the deploy folder by SHA-256.
- The brand canon is `01-brand-system/brand-system.md`.
- Standalone Claude Design closed on 2026-12-14. Its tools now live in Claude as artifact types.

## Who does what

- **Claude (claude.ai).** The artifacts connector in Claude Code creates apps, design systems, designs and
  decks directly in your Claude account. They start out private. No claude.ai session has to be started for any
  phase. You use claude.ai to:
  - look at them;
  - share or publish them (the connector can't change who sees an artifact);
  - install an app as a Mac app.
- **Claude Code.** Claude starts each phase's session, and you open one only if you want to watch or steer.
  When a phase finishes, Claude checks its work and starts the next. Sometimes the app asks you to confirm a
  start; that's one click on the card.
- **Yours:**
  - the YubiKey tap on each signed commit;
  - every `git push`;
  - the go-ahead before each public deploy of the site;
  - every AWS console action.

## The Claude tool behind each phase

| Phase | Claude tool | Source kept in the repo | Goes live by |
|---|---|---|---|
| 1 App | An artifact page with capabilities: `db` saves data, `mcp` uses your connectors, `sample` asks Claude, `desktop` installs it as a Mac app | `workspace/collateral/claude-artifacts/<app>/` | Publishing to your Claude account; you share it |
| 2 Website | The Design type, for mockups on a canvas | `workspace/collateral/landing-page/` (`index.html`, `founder.html`, `intake.html`) | Copying to the Cloudflare Worker `shy-grass-fccd`, after you approve |
| 3 Design | The Design System, Design and Slides types | `01-brand-system/` and `workspace/collateral/` | Publishing to Claude, plus PNG and PDF exports in the repo |

Each source stays in the repo, so the backup bundle and the Drive snapshot cover it.

## Phase 1: the app (brainstormed 2026-12-16; paused)

- **The brainstorm (done 2026-12-16):** [`phase1-app-brainstorm-2026-12-16.md`](phase1-app-brainstorm-2026-12-16.md).
  - It ranks 17 checked ideas, each with who uses it, what it does, the capabilities it needs, the build effort and
    what it earns or saves.
  - It explains where the business sits in informatics.
  - The three ideas from the planning questions survive in merged form.
  - The recommended first pick is a private sales desk. Its first tab, Leads, runs STATUS step 5's trigger-matched
    outreach.
- **The build.** After you pick, Phase 1's own session builds it:
  - it reads the connector's `guide` (intent "other", then the editorial topic) and `describe_capabilities`
    for each capability it uses;
  - it writes the source in the repo, then publishes it;
  - you try it in claude.ai, then share it or install it.
- **Copy rules for an app buyers will see:**
  - prices only from `OFFERINGS.md`;
  - the entity disclosure and "Powered by TRINC";
  - no ChEMBL ids;
  - none of the retired claims.
- **Done when:** you've used it, it passes `trinc-business:brand-check` if buyers will see it, and its source
  is committed.

## Phase 2: trevorobeyinc.com (own session; paused and restarted 2026-12-16; done the same day)

Goal: make the live site sell what can be sold now. Nothing goes live until you approve it.

1. Check that the live `/`, `/founder` and `/intake` match the repo byte for byte.
2. Audit the pages with the repo's own skills:
   - `trinc-design:web-surface` for accessibility and copy;
   - `trinc-business:brand-check` for the disclosure;
   - `trinc-marketing:collateral-audit` for prices and claims against `OFFERINGS.md`.

   Then ask you about the offer cards. They run in this order: Investor Pre-Mortem, Failed Trial Archaeology,
   Trial Design Benchmark Pack. `STATUS.md` says Pre-Mortem has no fulfilment path, Archaeology's sheet is on
   hold, and the Benchmark Pack is the proven SKU.
3. Take your changes and the audit list, and mock the pages up on a Claude Design canvas (`create_from_type`,
   Design, slug `bcd2878f-a88d-4094-a616-8e39d8a5fd8a`). Make one artboard per page, at desktop and phone
   width, in the site's current brand tokens.
4. You review the canvas in claude.ai and choose. The session then builds your choice into the three
   self-contained HTML files on its branch, with no framework and no analytics.
5. Verify locally:
   - open each page in the browser pane at desktop and phone width;
   - run `web-surface` and `brand-check` again;
   - check every link.
6. **Deploy only after you approve:**
   - back up the live pages under `~/.claude/backups/trinc-landing/<timestamp>/`, as on 2026-12-13;
   - copy the three files to `/Users/myhome/trinc-landing-deploy/public/`;
   - run `npx --yes wrangler@4.172.1 deploy` there;
   - confirm each live page's SHA-256 matches the branch.
7. Make a signed commit on the branch. Claude merges it into the main checkout when you say so, and you push.

- **Small follow-ups later:**
  - once the paper posts, the bioRxiv DOI goes in three places: `founder.html` #publications, its
    ScholarlyArticle JSON-LD, and the homepage's founder line;
  - links to the Phase 1 app and the Phase 3 collateral.
- Phase 2 uses the brand tokens the site already has, so it doesn't wait for Phase 3.
- **Done when:** you've approved the deploy, the live pages match the branch, and the commit is merged and
  pushed.

## Phase 3: design (own session, after Phase 2; paused, then restarted late on 2026-12-16; done 2026-12-17)

Re-scoped for Data as a Service (DaaS): AWS Data Exchange (ADX) is closing, so nothing here names ADX.

1. **The Design System** (`create_from_type`, slug `23336be2-ea67-47fa-abc1-ead8c645a326`). It holds:
   - a README;
   - tokens: the seven colors, intake's error colour and its selected-card surface, the type scale, spacing and
     radius;
   - components with live previews: buttons, cards, data tables, citation-ID chips, and the TR monogram with
     its five variants;
   - assets: the logo PNGs in `01-brand-system/`.

   It's built from `brand-system.md` and the live site's CSS. Where they disagree, the live CSS wins and the
   docs get corrected. `brand-system.md` also names a Figma file as the source of truth (April 2026). The
   repo's note about that file, `figma-reference.md`, was never filled in. The session asks you whether the
   Claude design system replaces the Figma file. You answered on 2026-12-17: it does, and the Figma file is
   kept as history (`01-brand-system/figma-reference.md`).
   - **DaaS:** its surfaces list names the AWS Marketplace seller profile and the feed's DaaS listing, and
     `brand-system.md`'s "AWS Data Exchange seller profile" line is corrected with it.
   - The engine `CLAUDE.md`'s Brand Identity line names Inter and SF Mono/Fira Code, but the live CSS is IBM
     Plex: it is corrected too.
2. **Sales collateral** (Design type, with PDF exports): the Trial Design Benchmark Pack offer sheet
   (`workspace/collateral/one-pagers/trial-design-benchmark-pack.md`) and its ALS sample
   (`workspace/collateral/samples/trial-design-benchmark-sample-als.md`). The session runs
   `trinc-engineering:deliverable-preflight` on the sample. The Failed Trial Archaeology sheet stays on hold,
   as `STATUS.md` says. The site sells Archaeology in `OFFERINGS.md`'s wording, your informed choice of
   2026-12-16, so the Phase 2 audit's finding 3 stays open on purpose.
3. **Pitch deck** (Slides, slug `3e9dc3d6-8a10-4143-ac0b-5af4f2b03a61`): the problem, how the citation check
   works, the proven SKU with its `OFFERINGS.md` price, a sample excerpt, and how to buy. The tagline and the
   elevator line appear word for word.
   - **DaaS:** how to buy is the direct route: the `/intake` form, the turnaround `OFFERINGS.md` states, then
     one sealed ZIP handed over.
   - The feed appears only as the site words it: "Being listed on AWS Marketplace as Data as a Service; not
     yet available to subscribe." No ADX, no feed price and no refresh schedule.
4. **AWS and social visuals** (Design type), all of them profile images only: `STATUS.md` says no social
   channel gets switched on before the first sale.
   - **DaaS:** the images the feed's DaaS listing and the AWS Marketplace seller profile take, at the sizes
     AWS's own pages give. You upload the seller logo in Partner Central → Settings → Profiles, and the product
     logo and the listing images with the product's details at the DaaS runbook's step 4.2. They carry no price,
     no "available" and no refresh schedule.
   - A LinkedIn banner and Google Business Profile images.
   - Optional: an og:image for trevorobeyinc.com, handed back unwired. Putting it on the site is a website
     change, which you approve.

- **Every piece:**
  - `brand-check` and `collateral-audit` pass;
  - PNG and PDF exports are rendered with the headless shell (no Dock icon) and kept in the repo;
  - each gets a signed commit, which you push.
- **Done when:** you've reviewed all four in claude.ai, the checks pass, the exports are committed and the
  branch is merged on your word.

**Done (2026-12-17).** You reviewed all four pieces in claude.ai.
- Four signed commits built them: `1a9a74a8`, `d2f4a9d1`, `a40352b4` and `83cd45e4`.
- An independent review then confirmed 27 findings. `5e4a5ce8` fixed the ones in Phase 3's own files.
- The exports are in the repo. The four artifacts are in claude.ai, private to you.
- **Open for counsel:**
  - Cal. Bus. & Prof. Code §17910.5(a) bars anyone but a corporation from using "Inc." in a fictitious business
    name.
  - The canon cites that section as the reason for the entity disclosure.
  - It belongs with item 38 of `08-contracts-legal/decision-sheet-2026-11.md`.
  - The canon is unchanged until counsel answers.

## Phase 4: AWS, as Data as a Service (first since 2026-12-16)

> **Found 2026-12-16.** AWS announced the end of AWS Data Exchange on 2026-12-15.
> - From 2027-01-15 it takes no new products and no new subscribers, and it ends on 2028-02-28.
> - No ADX product of yours was ever listed, so nothing live is affected.
> - Its replacement, Data as a Service on AWS Marketplace, has no deadline. The seller hosts the delivery.

**Your decisions (2026-12-16):**
- DaaS goes first, and Phases 1 to 3 wait.
- The infra freeze lifts for one AWS stack, `trinc-daas-feed`: the registration page, the S3 bucket and email alerts,
  with no stored AWS keys.
- Contract pricing.
- One product: all 12 areas, one price.

The plan, the console runbook and your decision sheet are in
[`03-platforms/aws-marketplace-daas/`](../03-platforms/aws-marketplace-daas/README.md). In short:
- **Money and standing first:**
  - the business bank account;
  - the AWS payout moved off the personal Varo account (ending 262);
  - the legal-name change request (`03-platforms/aws-data-exchange/legal-name-change-request.md`);
  - the LLC-12 and the FTB 3522.
- **Feed v1.1,** in its own session: honest columns, the new fields, a coded stop reason and truthful listing copy.
  `STATUS.md` says the feed isn't worth paying for as built.
- **The stack** is built in this session. You deploy it, upload the data and create the product in Partner Central.
- **A test buyer,** a second AWS account, goes through the whole flow while the product is Limited.
- **A truth pass on the live seller bio** (595 of 600 characters). The bio names Investor Pre-Mortem, Failed
  Trial Archaeology and Conference Synthesis. `STATUS.md` says the first has no fulfilment path, the second's
  sheet is on hold, and the third isn't being sold now. The citation claims stay at full strength.
- **Public** only when all of that holds and your price is in `OFFERINGS.md`.

Claude's AWS access stays read-only.

## Where the reminder lives

The reminder to do AWS after Phase 3 no longer applies: since 2026-12-16 the AWS work comes first. The decisions are
recorded in:
- the continuity board: Current focus and the Log for 2026-12-16;
- Claude Code's file memory: `aws-data-exchange-end-of-support` and `business-buildout-plan-2026-12`, both in the
  `MEMORY.md` index that every session loads;
- `STATUS.md` step 7.
