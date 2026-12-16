# Business build-out plan: app, website, design, then AWS

> **Approved by the operator on 2026-12-16** in the Desktop Claude Code session that wrote it. "You" is the
> operator and "I" is Claude. Paths are relative to the `Trevor Robey Intelligence Network Citations/` folder
> unless they start with `/` or `~`. Progress goes on the continuity board, not here; this file changes only
> when the plan does. Prices and offers still come only from `OFFERINGS.md`, and the money plan in the root
> `STATUS.md` still holds.

## The phases

| Phase | What | State on 2026-12-16 |
|---|---|---|
| 1 | An app made with Claude's app tool | **On hold.** Brainstorm first; build nothing yet. |
| 2 | The website, trevorobeyinc.com | Started in its own session |
| 3 | Design: a design system, sales collateral, a pitch deck, AWS and social visuals | Starts after Phase 2 |
| 4 | AWS Data Exchange: the seller account up and running | Starts after Phase 3. **Claude reminds you then.** |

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

## Phase 1: the app (on hold until we brainstorm)

- **The brainstorm.** When you say "brainstorm the app", Claude brings four to six ideas tied to the business.
  Each idea comes with who uses it, what it does, the capabilities it needs, the build effort, and what it
  earns or saves. The list starts with the three from the planning questions (buyer sample explorer, business
  console, cohort and quote helper) and adds new ones.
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

## Phase 2: trevorobeyinc.com (own session)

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

## Phase 3: design (own session, after Phase 2)

1. **The Design System** (`create_from_type`, slug `23336be2-ea67-47fa-abc1-ead8c645a326`). It holds:
   - a README;
   - tokens: the seven colors, the type scale, spacing and radius;
   - components with live previews: buttons, cards, data tables, citation-ID chips, and the TR monogram with
     its five variants;
   - assets: the logo PNGs in `01-brand-system/`.

   It's built from `brand-system.md` and the live site's CSS. Where they disagree, the live CSS wins and the
   docs get corrected. `brand-system.md` also names a Figma file as the source of truth (April 2026). The
   repo's note about that file, `figma-reference.md`, was never filled in. The session asks you whether the
   Claude design system replaces the Figma file.
2. **Sales collateral** (Design type, with PDF exports): the Trial Design Benchmark Pack offer sheet
   (`workspace/collateral/one-pagers/trial-design-benchmark-pack.md`) and its ALS sample
   (`workspace/collateral/samples/trial-design-benchmark-sample-als.md`). The session runs
   `trinc-engineering:deliverable-preflight` on the sample. The Failed Trial Archaeology sheet stays on hold,
   as `STATUS.md` says.
3. **Pitch deck** (Slides, slug `3e9dc3d6-8a10-4143-ac0b-5af4f2b03a61`): the problem, how the citation check
   works, the proven SKU with its `OFFERINGS.md` price, a sample excerpt, and how to buy. The tagline and the
   elevator line appear word for word.
4. **AWS and social visuals** (Design type): product images for the AWS listing (Phase 4 uses them), a
   LinkedIn banner, and Google Business Profile images. These are profile images only: `STATUS.md` says no
   social channel gets switched on before the first sale.

- **Every piece:**
  - `brand-check` and `collateral-audit` pass;
  - PNG and PDF exports are rendered with the headless shell (no Dock icon) and kept in the repo;
  - each gets a signed commit, which you push.
- **Done when:** you've reviewed all four in claude.ai, the checks pass and the exports are committed. **Then
  Claude reminds you that the AWS work is next.**

## Phase 4: AWS Data Exchange (after Phase 3; its full plan gets written then)

The seller account and its public profile already exist. The account is registered and has been cleared for
paid products since July 2026, and its bio is live. "Up and running" means the first product is listed and
its payouts go to the right account. The plan will cover:
- **Money and standing first:**
  - open the business bank account;
  - move the AWS payout off the personal Varo account (ending 262);
  - ask AWS to change the legal name (`03-platforms/aws-data-exchange/legal-name-change-request.md`);
  - file the LLC-12 and the FTB 3522, which have no filing recorded yet.
- **Feed v1.1,** about three days of Claude's work (`trinc-engineering:feed-refresh`, staged through
  `scripts/refresh-graveyard-feeds.sh`): honest columns, the new fields, a coded stop reason, and truthful
  listing copy. `STATUS.md` says the feed isn't worth paying for as built.
- **Your decision sheet:**
  - which products;
  - the prices: yours, or from `OFFERINGS.md`;
  - durations;
  - auto-renew, which can't be changed after the offer is created.
- **A truth pass on the live seller bio** (595 of 600 characters). The bio names Investor Pre-Mortem, Failed
  Trial Archaeology and Conference Synthesis. `STATUS.md` says the first has no fulfilment path, the second's
  sheet is on hold, and the third isn't being sold now. The citation claims stay at full strength.
- **You upload and Finalize** in the Marketplace Management Portal. Finalize publishes immediately. Claude's
  AWS access stays read-only.

## Where the reminder lives

- The continuity board: the top of Current focus (dated 2026-12-16) and that day's Log entry.
- Claude Code's file memory for this repo: `business-buildout-plan-2026-12`, listed in the `MEMORY.md` index
  that every session loads.
