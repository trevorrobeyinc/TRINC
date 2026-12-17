"use strict";

// stop-reason-category.js — a versioned, rule-based code for a ClinicalTrials.gov `whyStopped` text
// (Trial Graveyard Feed v1.1, 2026-12-16). Deterministic: regular expressions over the sponsor's own
// words, no model, no network, no clock. The sponsor's text always ships beside the code as the
// evidence, so a buyer can audit every row.
//
// WHY RULES NEED MORE THAN KEYWORDS. The 2026-11-04 draft (12 crude regexes, any match counts)
// covered 78.8% of the 6,623 reasoned rows of the 2026-10-21 refresh, but it read words, not
// meaning. Measured on that refresh: 414 rows mention "safety", and about 317 of them do so in a
// disclaimer ("Sponsor decision, the decision is not related to any safety concern."). With safety
// ranked first, a keyword rule codes those business stops as safety stops — the most damaging error
// this field could make, because it invents a safety signal. So every rule here is checked inside its
// own clause for a disclaimer before it counts, and the precedence is fixed and published.
//
// OUTPUT. `category` is ONE code per trial: the highest-precedence category matched. `categories` is
// every category matched, in precedence order, so a reason like "Low accrual and lack of funding" is
// not flattened. `not_stated` means the sponsor gave no reason; `unclassified` means it gave one that
// no rule matches. The two are never merged: an absent reason and an uncoded reason are different facts.
//
// MEASURED. Version 1.0 has 14 categories. On the 2026-10-21 refresh it codes 5,619 of the 6,623 rows
// that state a reason (84.8%) and leaves 1,004 `unclassified`; each batch of rules was reviewed against
// every row it changed. A feed build reports its own coverage in summary.json.
//
// CHANGING THE RULES. Any change to a pattern, a negation cue or the order is a new
// STOP_REASON_RULES_VERSION, because the version is what lets a buyer compare two revisions. Tests:
// tests/graveyard-feed.test.js.

const STOP_REASON_RULES_VERSION = "1.0";

// The two outcomes that are not rule categories.
const NOT_STATED = "not_stated";
const UNCLASSIFIED = "unclassified";

const ch = (...codes) => String.fromCharCode(...codes);
const SINGLE_QUOTES = new RegExp(`[${ch(0x2018, 0x2019, 0x201a, 0x2032)}]`, "g");
const DOUBLE_QUOTES = new RegExp(`[${ch(0x201c, 0x201d, 0x201e, 0x2033)}]`, "g");
const DASHES = new RegExp(`[${ch(0x2010)}-${ch(0x2015)}${ch(0x2212)}]`, "g");
const NBSP = new RegExp(ch(0x00a0), "g");

// A disclaimer that names a reason only to deny it: "not due to", "not related to any", "not a
// consequence of", "unrelated to", "not based on", "not driven by", "not for … reasons", "not out of
// concern for", "rather than". Applies to every rule. The cue must sit directly on the attribution
// word (only filler words between), so "enrollment was not completed due to toxicity" is NOT a
// disclaimer of toxicity. Its scope is the denied list that follows it (see attributionDisclaimed).
const ATTRIBUTION_DISCLAIMER = new RegExp(
  "(?:\\b(?:not|nor|never)(?:\\s+(?:been|being|made|directly|primarily|solely|specifically|necessarily|" +
    "in\\s+any\\s+way|at\\s+all|a|an|any|the|in\\s+part))*\\s+(?:due|related|relating|relate|based|linked|" +
    "driven|prompted|caused|attributable|connected|associated|owing|motivated|triggered|because|for|resulting|" +
    "result|consequence|outcome|reflection|out\\s+of|in\\s+response|in\\s+relation|influenced)\\b" +
    "|\\bunrelated\\b|\\bindependent(?:ly)?\\s+of\\b|\\b(?:rather|other)\\s+than\\b|\\birrespective\\s+of\\b|" +
    "\\bregardless\\s+of\\b|\\bwithout\\s+(?:any\\s+)?(?:relation|connection)\\b)",
  "g"
);
// A disclaimer denies the list right after it ("not related to any safety, efficacy or quality
// concern"), not the rest of its clause: "not driven by safety, based on portfolio prioritisation"
// still asserts the portfolio reason. The list ends at a new attribution or a finite verb, and it is
// at most fourteen words long ("not due to any specific safety reasons or a request from a regulatory
// authority" is one list).
const REATTRIBUTION = /\b(?:due\s+to|based\s+on|because|owing\s+to|caused\s+by|driven\s+by|rather|instead|but|so|therefore|thus|hence|was|were|is|are|has|have|had|will|would|did|decided|made)\b/;
// "not based on any safety concerns …, or influenced by the COVID-19 pandemic": an "or" that repeats an
// attribution word continues the same denial, so the list restarts there.
const DISCLAIMER_CONTINUATION = /\b(?:or|nor)\s+(?:\w+\s+)?(?:due|related|based|linked|driven|prompted|caused|attributable|connected|associated|owing|motivated|triggered|influenced|because)\b/g;
function attributionDisclaimed(before) {
  let last = null;
  for (const m of before.matchAll(ATTRIBUTION_DISCLAIMER)) last = m;
  if (!last) return false;
  let gap = before.slice(last.index + last[0].length);
  let next = null;
  for (const m of gap.matchAll(DISCLAIMER_CONTINUATION)) next = m;
  if (next) gap = gap.slice(next.index + next[0].length);
  if (REATTRIBUTION.test(gap)) return false;
  return gap.split(/[\s-]+/).filter(Boolean).length <= 14;
}

// A plain negation shortly before the term: "no new safety signals", "no related deaths", "without any
// safety concerns", "non-safety", "neither safety nor efficacy", "no impact/concern of subject rights,
// welfare, safety". Scope: up to six words, broken by " and " or " with " ("no responders and high
// toxicity" asserts toxicity), but not by "or", "nor", "and/or" or a comma, which continue a denied list.
// Used only by rules whose term is never itself a failure statement (safety terms), because for
// efficacy a plain negation IS the failure ("no clinical benefit").
const PLAIN_NEGATION_CUE = /\b(?:no|not|non|without|neither|nor|never)\b/g;
function plainNegated(before) {
  let last = null;
  for (const m of before.matchAll(PLAIN_NEGATION_CUE)) last = m;
  if (!last) return false;
  const gap = before.slice(last.index + last[0].length);
  if (/\s(?:and|with|while|which|that)\s/.test(gap.replace(/\band\/or\b/g, "or"))) return false;
  const words = gap.split(/[\s-]+/).filter(Boolean);
  return words.length <= 6;
}

// After an efficacy term, a word that turns the phrase into a statement about the absence of a
// concern ("no safety or efficacy concerns"): it disclaims only together with a "no" that opened it.
const CONCERN_SUFFIX = /^[\s-]*(?:[a-z/]+\s+){0,3}?(?:concerns?|issues?|signals?|observations?|findings?|trends?|problems?|reasons?|data|risks?|events?)\b/;

// Text after "safety" that makes it a study activity, not a reason: "safety follow-up", "safety data",
// "safety endpoint", "safety review committee".
const SAFETY_ACTIVITY_SUFFIX = new RegExp(
  "^[\\s-]*(?:and\\s+(?:efficacy|tolerability|pharmacokinetics?|pk)\\s+)?(?:follow[\\s-]?up|monitoring|" +
    "assessments?|evaluations?|visits?|population|analysis\\s+set|set|run[\\s-]?in|lead[\\s-]?in|cohort|reporting|" +
    "database|(?:review\\s+)?committee|board|extension|study|data|information|period|phase|end\\s?points?|" +
    "objectives?|outcomes?\\s+measures?|parameters?|labs?|laboratory|profile\\s+(?:remain\\w*|was|is|has|of))\\b"
);
// Text after "safety" (or a benefit-risk term) that reassures rather than warns: "the safety profile
// remained unchanged", "benefit-risk profile unchanged", "safety and pharmacokinetics have been
// characterized". Up to eight words between, none of them a concern word or a negation.
const SAFETY_REASSURANCE_SUFFIX = new RegExp(
  "^(?:[\\s-]+(?!concerns?\\b|issues?\\b|signals?\\b|problems?\\b|events?\\b|not\\b|no\\b|never\\b|longer\\b|" +
    "unfavou?rable\\b|negative\\b|worse\\b)[a-z0-9/&.'-]+){0,8}?[\\s-]+" +
    "(?:remain(?:ed|s)?\\s+(?:unchanged|favou?rable|positive|acceptable|consistent)|(?:was|were|is|are|has\\s+been|" +
    "have\\s+been|had\\s+been)\\s+(?:unchanged|acceptable|favou?rable|good|reassuring|consistent|characteri[sz]ed|" +
    "evaluated|assessed|as\\s+expected)|unchanged)\\b"
);
// Text after a benefit-risk term that makes it the thing measured, not a verdict: "lack of risk-benefit data".
const BENEFIT_RISK_ACTIVITY_SUFFIX = /^[\s-]*(?:data|information|evidence)\b/;
// A dose-limiting-toxicity window is a study procedure: "Wait for the DLT period", "DLT assessment".
const DLT_ACTIVITY_SUFFIX = /^[\s-]*(?:assessments?|periods?|evaluations?|windows?|observation(?:\s+period)?|review)\b/;
// After an efficacy term, the people or outreach it describes: "poor response to recruitment efforts",
// "low response rate from potential participants" are about enrollment, not about the treatment.
const OUTREACH_SUFFIX = /^\s+(?:rates?\s+)?(?:to|from|of|among)\s+(?:the\s+)?(?:\w+\s+)?(?:recruit\w*|enrol\w*|accru\w*|advertis\w*|invitations?|outreach|mailings?|participants?|potential|patients?|subjects?|volunteers?|sites?|centers?|centres?|investigators?|physicians?|referr\w*)\b/;
// Words before a sufficiency term that turn it into a shortfall: "unable to recruit enough patients".
const SHORTFALL_PREFIX = /\b(?:unable|inability|fail\w*|could\s+not|cannot|can\s+not|did\s+not|lack\s+of|dif+\w*cult\w*|recruit\w*|enrol\w*|accru\w*|includ\w*|find|finding|obtain|obtaining|collect|collecting)\s+(?:[\w-]+\s+){0,3}$/;
// The side effect a trial was designed to study is its subject, not a harm it caused.
const STUDIED_EFFECT_PREFIX = /\b(?:studied|targeted|investigated|intended)\s+$/;
// Text before "safety" that reassures, names an agency, or makes it the object of a study activity:
// "an acceptable safety profile", "Ministry of Food and Drug Safety", "results on safety".
const SAFETY_UNLESS_PREFIX = new RegExp(
  "(?:\\b(?:acceptable|favou?rable|good|reassuring|known|similar|consistent|expected|established|excellent|benign|" +
    "adequate|positive)\\s+(?:\\w+\\s+)?|\\bfood\\s+and\\s+drug\\s+|\\b(?:results?|data|information|findings|" +
    "evaluation|assessment|analysis|characteri[sz]ation|review)\\s+(?:on|of|for|regarding|about)\\s+(?:the\\s+)?" +
    "(?:\\w+\\s+)?)$"
);
// A clause about recruitment: "endpoints will not be achieved" there is a consequence of enrollment.
const ENROLLMENT_CLAUSE = /\b(?:enrol\w*|accru\w*|recruit\w*|includ\w*|inclusions?|eligib\w*|sample\s+size|(?:patient|participant|subject)\s+targets?)\b/;
// A clause about the investigator's own person: "PI passed away", "the PI is dealing with … side effects".
const PERSONNEL_CLAUSE = /\b(?:pi|principal\s+investigator|principle\s+investigator|investigator|physician|doctor|coordinator|study\s+director)\b/;

function rule(re, opts = {}) {
  return Object.freeze({ re: new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`), ...opts });
}

// Precedence order: the first category matched is the trial's `category`. Read the order as "most
// specific, most decision-relevant first": a safety stop outranks everything; efficacy outranks
// operational reasons; a pandemic and supply or regulatory events outrank the enrollment shortfall
// they often cause; "objectives met" ranks below every problem, because a stated problem is the reason
// even when enough data had been gathered; a monitoring committee's decision and a generic "sponsor
// decision" rank last among causes, because they name who decided, and usually wrap a more specific
// reason; and "never started" ranks below every cause, because it restates the outcome.
const CATEGORIES = Object.freeze([
  {
    id: "safety",
    label: "Safety or toxicity",
    description: "Adverse events, toxicity, deaths, poor tolerability, or an unfavourable benefit-risk balance.",
    rules: [
      rule(/\bsafety\b/, {
        plainNegation: true,
        unlessSuffix: [SAFETY_ACTIVITY_SUFFIX, SAFETY_REASSURANCE_SUFFIX],
        unlessPrefix: SAFETY_UNLESS_PREFIX,
      }),
      // New safety information is a reason even though "safety data" alone is an activity.
      rule(/\b(?:new|emerging|emergent|unfavou?rable|concerning|negative|additional)\s+(?:\w+\s+)?safety\s+(?:data|information|findings|signals?|results?)\b/, {
        plainNegation: true,
      }),
      rule(/toxicit\w*|\btoxic\b/, { plainNegation: true }),
      rule(/\badverse\s+(?:drug\s+)?(?:events?|effects?|reactions?|findings?|outcomes?|experiences?)\b|\b(?:saes?|aes)\b|\bdue\s+to\s+(?:an?\s+)?aes?\b/, {
        plainNegation: true,
      }),
      rule(/\bside[\s-]effects?\b/, {
        plainNegation: true,
        unlessClause: PERSONNEL_CLAUSE,
        unlessPrefix: STUDIED_EFFECT_PREFIX,
      }),
      rule(/\b(?:poor(?:ly)?|un|in)[\s-]?tolera(?:ted|ble|bility|nce)\b|\bnot\s+(?:well\s+)?tolerated\b|\btolerability\s+(?:concerns?|issues?|problems?)\b|\b(?:cannot|can\s+not|could\s+not|did\s+not|do\s+not|unable\s+to)\s+tolerate\b/),
      rule(/\b(?:risk|benefit)\s*(?:[-/]|to|and|vs\.?|versus)\s*(?:benefit|risk)\b/, {
        plainNegation: true,
        unlessSuffix: [SAFETY_REASSURANCE_SUFFIX, BENEFIT_RISK_ACTIVITY_SUFFIX],
      }),
      rule(/\bdeaths?\b|\bdied\b|\bfatal(?:ity|ities)?\b|\bmortality\s+(?:imbalance|increase|risk)\b|\b(?:increased|excess(?:ive)?|higher)\s+(?:of\s+)?mortality\b/, {
        plainNegation: true,
        unlessClause: PERSONNEL_CLAUSE,
      }),
      rule(/\bdose[\s-]limiting(?:\s+toxicit(?:y|ies))?|\bdlts?\b/, { plainNegation: true, unlessSuffix: [DLT_ACTIVITY_SUFFIX] }),
      rule(/\bharm(?:ful)?\b/, { plainNegation: true }),
      rule(/\b(?:increased|worsening|worsened|higher)\s+(?:\w+\s+){0,2}?(?:disease\s+activity|relapse\s+rates?|relapses)\b/, { plainNegation: true }),
      rule(/\b(?:excess(?:ive)?|unacceptabl[ey](?:\s+high)?|increased|higher(?:\s+than\s+(?:expected|anticipated))?)\s+risks?\s+(?:of|in|for|to)\b/, { plainNegation: true }),
      rule(/\b(?:abnormal|elevated|elevations?\s+(?:in|of))\s+(?:\w+\s+){0,2}?(?:liver|hepatic|renal|kidney|cardiac|laborator\w*|lab|labs|blood|biochemi\w*|enzymes?|transaminases?|qtc?)\b/, { plainNegation: true }),
      rule(/\b(?:unable\s+to|could\s+not|did\s+not|failed\s+to)\s+(?:\w+\s+)?(?:determine|identify|find|establish|define)\s+(?:the\s+|a\s+|an\s+)?(?:optimum\s+|optimal\s+|maximum\s+|well[\s-]+)?tolerated\s+dose\b/),
    ],
  },
  {
    id: "efficacy",
    label: "Efficacy or futility",
    description:
      "Lack of efficacy, futility, a missed primary endpoint, a low probability of success or an interim-analysis " +
      "decision; in rare cases a positive result.",
    rules: [
      rule(/\bfutil(?:e|ity)\b/),
      rule(/\b(?:lack(?:ing)?|absence|loss|insufficient|inadequate|limited|low|poor|modest|minimal|disappointing|negative|weak|unconvincing|marginal|suboptimal)\s+(?:of\s+)?(?:(?:a|an|the|any|clear|robust|clinical(?:ly)?|significant|sufficient|meaningful|expected|promising|anticipated|improved|potential|therapeutic|treatment|tumou?r|objective|overall|survival|progression-free|anti-?tumou?r|biological|cognitive|functional|statistical(?:ly)?|demonstrable|convincing|signal\s+of|evidence\s+of|likelihood\s+of|probability\s+of)\s+){0,4}(?:efficacy|effect|effects|effectiveness|benefit|response|responses|activity|improvement|signal|results?|outcomes?|likelihood|probability|target\s+engagement)\b/, {
        unlessSuffix: [CONCERN_SUFFIX, OUTREACH_SUFFIX],
      }),
      // "Data" is a verdict only with an evaluative word: "insufficient data" is a shortfall, not futility.
      rule(/\b(?:negative|disappointing|unconvincing|weak|poor|unfavou?rable)\s+(?:\w+\s+)?data\b/),
      rule(/\bno\s+(?:(?:clinical(?:ly)?|significant|meaningful|apparent|evidence\s+of|sign\s+of|signal\s+of|demonstrable|observed|therapeutic|additional|further|objective|statistical(?:ly)?|relevant|sufficient|treatment|positive|anticipated|expected|clear|obvious|effective|real|substantial|measurable|discernible|detectable|convincing|overall|major|important|sustained|durable|added|incremental)\s+)*(?:efficacy|effects?|benefits?|response|responses|responders|activity|improvements?|differences?|advantages?)\b|\bno\s+(?:effective|positive|significant|meaningful|promising|encouraging|clear)\s+results?\b/, {
        unlessSuffix: [CONCERN_SUFFIX],
      }),
      rule(/\bnot\s+(?:been\s+)?(?:effective|efficacious|beneficial|superior|better)\b|\bineffective\b|\binefficac\w*/),
      // "Did not meet / has not demonstrated": a passive ("the target was not reached") is left to the
      // endpoint rules below, because its subject is as often a sample size as an endpoint.
      rule(/\b(?:did|does|do|would|could|will)\s+not\s+(?:\w+\s+)?(?:meet|reach|achieve|demonstrate|show|support|confirm|provide|yield|produce|improve|reduce|work)\b(?!\s+up\b)(?![^.;]{0,40}\b(?:enrol\w*|accru\w*|recruit\w*|safety|toxic\w*|adverse|timeline|target\s+number|sample\s+size)\b)|\b(?:has|have|had)\s+not\s+(?:yet\s+)?(?:met|reached|achieved|demonstrated|shown|confirmed|improved|reduced|worked)\b(?![^.;]{0,40}\b(?:enrol\w*|accru\w*|recruit\w*|safety|toxic\w*|adverse|timeline|target\s+number|sample\s+size)\b)/, {
        unlessClause: ENROLLMENT_CLAUSE,
      }),
      rule(/\bfail(?:ed|ure|s)?\s+(?:to\s+)?(?:meet|reach|achieve|demonstrate|show|confirm)\b(?![^.;]{0,40}\b(?:enrol\w*|accru\w*|recruit\w*|timeline|target\s+number|sample\s+size)\b)/, {
        unlessClause: ENROLLMENT_CLAUSE,
      }),
      rule(/\bunlikely\s+to\s+(?:meet|achieve|demonstrate|show|succeed|reach|be\s+(?:successful|positive)|result\s+in\s+(?:a\s+|any\s+)?(?:meaningful|significant|clinical\w*|positive))\b(?![^.;]{0,40}\b(?:enrol\w*|accru\w*|recruit\w*)\b)/),
      rule(/\bprimary\s+(?:efficacy\s+)?(?:end\s?points?|objectives?|outcomes?)\s+(?:was\s+|were\s+|has\s+been\s+|had\s+been\s+)?not\s+(?:met|reached|achieved)\b/),
      rule(/\b(?:end\s?points?|efficacy\s+objectives?)\s+(?:was\s+|were\s+|has\s+been\s+|have\s+been\s+|had\s+been\s+|could\s+not\s+be\s+|would\s+not\s+be\s+|will\s+not\s+be\s+)?not\s+(?:met|reached|achieved)\b|\b(?:end\s?points?|efficacy\s+objectives?)\s+(?:could|would|will)\s+not\s+be\s+(?:met|reached|achieved)\b|\bcriteri(?:a|on)\b(?:\s+[\w-]+){0,3}?\s+(?:was\s+|were\s+|has\s+been\s+|have\s+been\s+)?not\s+(?:met|reached|achieved|fulfilled)\b|\btarget\s+for\s+(?:continuing|continuation|proceeding|progression|moving)\b(?:\s+[\w-]+){0,5}?\s+(?:was\s+|were\s+)?not\s+(?:met|reached|achieved)\b/, {
        unlessClause: ENROLLMENT_CLAUSE,
      }),
      rule(/\bin?terim\s+(?:efficacy\s+|futility\s+)?(?:an\w{0,2}ys[ie]s|results?|data|review|look|evaluation)\b|\bpre-?(?:planned|specified)\s+(?:interim\s+|futility\s+)?an\w{0,2}ys[ie]s\b/),
      rule(/\bprobability\s+of\s+(?:success|a\s+positive|positive)\b/),
      rule(/\b(?:did|does|do|has|have|had|could|would|will)\s+not\s+(?:\w+\s+)?(?:meet|reach|achieve)\s+(?:the\s+|its\s+|their\s+)?(?:(?:efficacy|primary|clinical|co-?primary|pre-?specified|main|key)\s+){1,2}(?:end\s?points?|objectives?|outcomes?)\b/),
      rule(/\bnot\s+enough\s+(?:\w+\s+)?(?:responses?|responders?|efficacy|benefit|activity)\b|\b(?:benefit|efficacy|responses?|activity|results?|data)\b(?:\s+\w+){0,3}?\s+(?:did|does|do)\s+not\s+(?:justify|warrant|support)\b/),
      rule(/\b(?:difference|effect|benefit|response|efficacy)\b(?:\s+[\w/-]+){0,8}?\s+(?:was|were|is)\s+(?:not\s+(?:sufficient|significant|large\s+enough)|insufficient|too\s+small)\b/),
      rule(/\b(?:similar|comparable|equivalent)\s+(?:\w+\s+){0,2}?(?:responses?|efficacy|outcomes?|results?|survival)\s+(?:rates?\s+)?(?:in|between|across|of)\s+(?:the\s+)?(?:two|both|all|treatment|study)\s+(?:arms?|groups?)\b/),
      rule(/\b(?:for|due\s+to|because\s+of|based\s+on)\s+(?:positive|overwhelming|early|demonstrated|clear)\s+(?:efficacy|results|benefit)\b/),
      rule(/\b(?:due\s+to|because\s+of)\s+(?:its\s+|the\s+)?efficacy\b/, { plainNegation: true }),
      rule(/\bfail(?:ed|ure|s|ing)?\s+(?:to\s+(?:meet|reach|achieve)\s+)?(?:the\s+|its\s+)?(?:\w+\s+)?(?:primary|efficacy|main|key|co-?primary)\s+(?:\w+\s+)?(?:end\s?points?|objectives?|outcomes?)\b|\b(?:not|failure\s+to|failing\s+to|fail\s+to|failed\s+to)\s+(?:meet|meeting|reach|reaching|achieve|achieving|attain\w*)\s+(?:the\s+|its\s+|their\s+|it's\s+)?(?:(?:(?:efficacy|primary|clinical|co-?primary|pre-?specified|main|key|pfs|os|survival)\s+){0,2}end\s?points?|(?:(?:efficacy|primary|clinical|co-?primary|pre-?specified|main|key)\s+){1,2}(?:objectives?|outcomes?))\b|\bfailure\s+of\s+(?:[\w'"-]+\s+){1,5}?to\s+(?:meet|reach|achieve|demonstrate|show)\b/, {
        unlessClause: ENROLLMENT_CLAUSE,
      }),
      rule(/\b(?:response|efficacy|futility|activity|go|continuation)\s+(?:criteria|criterion|thresholds?|rules?|boundar(?:y|ies))\s+(?:was\s+|were\s+|has\s+been\s+|have\s+been\s+)?not\s+(?:met|reached|achieved|fulfilled)\b/),
      rule(/\b(?:efficacy|activity|responses?|benefit|effects?|effectiveness|signals?|clinical\s+profile)\s+(?:was|were|is|are|has\s+been|have\s+been|appeared|proved|remained)\s+(?:(?:very|too|rather|only)\s+)?(?:limited|low|poor|insufficient|modest|minimal|disappointing|negative|weak|lacking|absent|marginal)\b|\b(?:efficacy|activity|responses?|benefit|effects?|signals?|data|results?)\s+(?:was|were|is|are)\s+(?:insufficiently|not\s+sufficiently)\s+(?:compelling|convincing|robust|promising|encouraging|strong)\b/, {
        unlessPrefix: /\b(?:safety|toxicity|adverse|side)\s+$/,
      }),
      rule(/\b(?:efficacy|benefit|clinical\s+benefit|response|activity|effect|effectiveness)\s+(?:was|were|has\s+been|had\s+been|could\s+not\s+be|would\s+not\s+be)\s+(?:not\s+)?(?:achieved|reached|met|demonstrated|shown|observed|seen|confirmed|established)\b/, {
        unlessPrefix: /\b(?:safety|toxicity|adverse)\s+(?:and\s+)?$/,
      }),
      rule(/\b(?:results?|analys[ie]s|outcomes?|data|findings)\s+(?:was|were|is|are|has\s+been|have\s+been|proved|appeared)\s+(?:(?:very|too|rather|only)\s+)?(?:negative|disappointing|unfavou?rable|inconclusive)\b/),
      rule(/\bnot\s+(?:a\s+|any\s+)?(?:statistically\s+|clinically\s+)?significant\s+(?:\w+\s+)?(?:effects?|differences?|benefits?|improvements?|changes?|reductions?|responses?)\b|\b(?:data|results?|findings|differences?|effects?)\s+(?:was|were|is|are)\s+not\s+(?:statistically\s+)?significant\b/),
      rule(/\b(?:did|does|do)\s+not\s+appear\s+to\s+(?:\w+\s+)?(?:lessen|reduce|improve|work|help|benefit|prevent|slow|delay|be\s+(?:effective|beneficial|efficacious))\b|\bnot\s+(?:a\s+|an\s+)?(?:useful|helpful|valuable)\b/),
    ],
  },
  {
    id: "covid19",
    label: "COVID-19",
    description: "The COVID-19 pandemic or the measures taken against it.",
    rules: [rule(/\bcovid|\bcoronavirus\b|\bcorona\b|\bsars[\s-]?cov|\bpandemic\b/)],
  },
  {
    id: "drug_supply",
    label: "Drug or device supply",
    description: "The study drug, device or comparator became unavailable: supply, manufacturing, shortage or expiry.",
    rules: [
      rule(/\b(?:drug|product|device|medication|vaccine|comparator|placebo|agent|compound|study\s+treatment|investigational\s+(?:product|drug|agent|medicinal\s+product)|imp)\s+(?:supply|supplies|shortage|availability|unavailability|manufactur\w*|production|stability|stocks?)\b|\bnot\s+enough\s+(?:study\s+)?(?:imp|drug|product|medication|vaccine|supply|supplies)\b/),
      rule(/\b(?:supply|supplies)\s+(?:of\s+(?:the\s+)?(?:study\s+)?(?:drug|product|device|medication|vaccine|treatment|agent|placebo|comparator)|issues?|problems?|chain|constraints?|shortage|interruption)\b|\bsupply\b/),
      rule(/\bmanufactur\w*\b/),
      rule(/\b(?:drug|product|device|medication|vaccine|placebo|comparator|agent|compound|study\s+treatment|investigational\s+(?:product|drug|agent))\s+(?:is\s+|was\s+|became\s+|has\s+become\s+|being\s+)?(?:no\s+longer\s+|not\s+)?(?:available|unavailable|supplied|provided|produced)\b/),
      rule(/\b(?:limited|lack\s+of|no|insufficient|reduced|restricted|un)\s*availab\w*\s+of\s+(?:the\s+)?(?:study\s+|investigational\s+)?(?:drug|product|device|medication|vaccine|placebo|agent|treatment|imp)\b|\bshortage\b|\b(?:drug|product|medication)\s+(?:expir\w*|recall\w*)|\bexpir\w*\s+of\s+(?:the\s+)?(?:study\s+)?(?:drug|product|medication)\b/),
      rule(/\b(?:drugs?|products?|devices?|medications?|vaccines?|isotopes?|(?:radio)?tracers?|materials?|imp|films?|placebo|comparators?|agents?|supplies|study\s+treatment)\s+(?:(?:is|are|was|were|became|has\s+become|have\s+become|being)\s+)?(?:unavailable|(?:no\s+longer|not)\s+available|expired)\b|^no\s+(?:study\s+)?(?:drugs?|products?|medication)\s*\.?$/),
      rule(/\bproduction\b(?:\s+[\w-]+){0,3}?\s+(?:is\s+|was\s+|has\s+been\s+)?(?:no\s+longer|not)\s+(?:available|possible|feasible)\b|\b(?:issues?|problems?|difficult\w*)\s+(?:with|in)\s+(?:the\s+)?(?:local\s+)?(?:production|synthesis|supply|manufactur\w*)\b/),
      rule(/\b(?:unable|not\s+able|not\s+possible|could\s+not|cannot|can\s+not)\s+(?:to\s+)?(?:\w+\s+)?(?:obtain|acquire|produce|procure|source|get|purchase)\b(?:\s+[\w-]+){0,4}?\s+(?:the\s+)?(?:drugs?|products?|devices?|medications?|materials?|imp|agents?|vaccines?|placebo|supplies|isotopes?|tracers?|study\s+(?:drug|treatment))\b|\b(?:would|will)\s+no\s+longer\s+(?:provide|supply)\b(?!\s+(?:\w+\s+)?(?:funding|funds|financial|support|money|budget))/),
      rule(/\b(?:removed|withdrawn|suspended|pulled)\s+from\s+(?:the\s+)?(?:\w+\s+)?(?:market|clinical\s+use)\b/),
    ],
  },
  {
    id: "regulatory_ethics",
    label: "Regulatory or ethics",
    description:
      "A regulator, ethics committee or IRB action (including a clinical hold), an approval, compliance or " +
      "inspection issue, or an ethical concern.",
    rules: [
      rule(/\bfda\b|\bema\b|\bmhra\b|\bpmda\b|\bnmpa\b|\bhealth\s+(?:canada|authorit\w*)|\bcompetent\s+authorit\w*|\bregulat\w*|\bmoh\b|\bministry\s+of\s+health\b/),
      rule(/\birbs?\b|\bethic\w*|\binstitutional\s+review\s+board|\bresearch\s+ethics|\bhrec\b|\bcomit(?:e|\xe9)\b|\birbo\b|\b(?:ec|rec|reb|erb)\s+(?:approval|submission|decision|review|request|refus\w*|reject\w*)\b|\bsubmission\s+to\s+(?:the\s+)?(?:ec|rec|reb|erb|irb)\b|\b(?:closed|terminated|stopped|suspended)\s+by\s+(?:the\s+)?(?:\w+\s+)?(?:ec|rec|reb|erb)\b/),
      rule(/\bclinical\s+hold\b|\bpartial\s+hold\b|\bput\s+on\s+hold\s+by\b|\bind\b|\bcta\b|\bgcp\b|\binspection\w*\b|\baudit\w*\b|\bnon-?complian\w*|\bcomplian\w*\s+(?:issues?|problems?|concerns?)|\bce[\s-]?(?:mark\w*|certif\w*)|\bapproval\s+(?:lapse\w*|expir\w*|withdr\w*|revoked|suspended|not\s+(?:granted|obtained|renewed))\b|\blapse\w*\s+(?:in|of)\s+(?:the\s+)?(?:\w+\s+)?approval\b/),
    ],
  },
  {
    id: "enrollment",
    label: "Enrollment or recruitment",
    description:
      "Recruitment or accrual fell short: slow or low enrollment, too few eligible participants, or none enrolled in a " +
      "trial that tried to enroll.",
    rules: [
      rule(/\b(?:low|poor|slow|slower|slowing|insuffic\w*|inadequate|limited|lack(?:ing)?|dif+\w*cult\w*|failure|failed|unable|inability|challeng\w*|problems?|issues?|scarce|scarcity|sluggish|few|fewer|minimal|modest|small|reduced|decreased|decrease|decline|declining|drop|lower|delayed|delay|stalled|stagna\w*|under|unsuccessful|disappointing|futile|unsatisfactory|hard|competing|competition|barriers?)\s+(?:(?:of|in|to|with|for|than|the|a|an|number|numbers|rate|rates|level|levels|pace|rhythm|speed|patient|participant|subject|study|trial|planned|expected|anticipated|target|eligible|enough|suitable|qualifying|appropriate|adequate|sufficient|additional|further|continued|ongoing|overall)\s+){0,4}(?:accru\w*|accural|acrual|enrol\w*|recruit\w*|recrut\w*|inclusions?|participants?|patients?|subjects?|volunteers?|candidates?|cases?|screening)\b/),
      // The term, then a shortfall. Stopping words ("accrual was halted") are deliberately absent:
      // stopping enrollment is the action a reason explains, not the reason.
      rule(/\b(?:accru\w*|accural|acrual|enrol\w*|recruit\w*|recrut\w*|inclusions?)\b(?:\s+(?:[\w/-]+)){0,6}?\s+(?:low|poor|slow|slower|insufficient|inadequate|(?:was|were|is|are|be|been|remained|being)\s+limited|difficult\w*|challeng\w*|problems?|issues?|lower|below|short|shortfall|lag\w*|stalled|behind|too\s+slow|not\s+(?:met|achieved|feasible|possible|reached|complete\w*|meet|reach|achieve|sufficient|adequate|enough|successful)|unsuccessful|futile|hard|harder|tough|unlikely)\b|\b(?:accru\w*|accural|acrual|enrol\w*|recruit\w*|recrut\w*|inclusions?)\s+(?:\w+\s+)?fail(?:ure|ed|s)?\b/),
      rule(/\b(?:not|unable|failed|failure|failing|inability)\s+(?:(?:be\s+)?able\s+)?(?:to\s+)?(?:meet|meeting|reach|reaching|achieve|achieving|attain|complete|hit)\s+(?:the\s+|its\s+|our\s+)?(?:(?:target(?:ed)?|planned|expected|required|projected|needed|minimum|desired|study|overall)\s+){0,2}(?:recruit\w*|enrol\w*|accru\w*|sample\s+size)\b/),
      // An attempt that failed: "could not be recruited", "unable to fulfill recruitment goals". "Not
      // enough" and "could not find" need a participant object ("not enough funding" and "could not find
      // a sponsor" are other reasons), and only completion words may stand between a verb and the term,
      // so "did not justify enrolling" (an efficacy reason) does not count.
      rule(/\bnot\s+(?:enough|sufficient)\s+(?:\w+\s+)?(?:patients?|participants?|subjects?|volunteers?|accrual|enrol\w*|recruit\w*|inclusions?|cases?|candidates?|people|individuals?)\b|\b(?:not\s+able|unable|could\s+not|cannot|can\s+not|failed)\s+(?:to\s+)?(?:(?:be|fully|adequately|successfully|sufficiently|complete|meet|reach|achieve|attain|fulfill|fulfil|hit|get|finish)\s+)?(?:the\s+|its\s+|our\s+)?(?:(?:subject|patient|participant|study)\s+)?(?:enrol|recruit|accru)\w*|\b(?:not\s+able|unable|could\s+not|did\s+not|failed)\s+(?:to\s+)?(?:find|identify|locate)\s+(?:\w+\s+){0,3}(?:patients?|participants?|subjects?|volunteers?|candidates?|cases?)\b|\bfeasibility\s+of\s+(?:recruit|enrol|accru)\w*|\b(?:(?:eligible|suitable|qualifying|study)\s+)?(?:patients?|participants?|subjects?|population|volunteers?)\s+(?:were\s+|was\s+|are\s+|is\s+)?(?:not\s+(?:found|available|identified)|scarce|unavailable)\b|\bscreen(?:ing)?\s+fail\w*|\bnumber\s+of\s+(?:\w+\s+){0,2}(?:patients?|participants?|subjects?|volunteers?|cases?)\s+(?:was|were|is|has\s+been)\s+(?:not\s+sufficient|insufficient|too\s+(?:low|small)|low|small|lower|inadequate|limited)\b/),
      // A plain "did not enroll": a recruitment failure for a trial that tried to enroll; for a WITHDRAWN
      // one it only restates the status (see not_started).
      rule(/\bdid\s+not\s+(?:(?:complete|completed|meet|reach|achieve|fully|successfully|adequately)\s+)?(?:the\s+|its\s+)?(?:enrol|recruit|accru)\w*/, {
        statusNotIn: ["WITHDRAWN"],
      }),
      rule(/^(?:poor\s+|low\s+|slow\s+|insufficient\s+|lack\s+of\s+)?(?:accrual|accural|acrual|enrol+ment|recruitment|inclusion)s?(?:\s+rates?)?\s*\.?$/),
      // Difficulty including or finding participants; a finding verb needs a participant object.
      rule(/\b(?:dif+\w*cult\w*|trouble|hard|problems?|impossible)\s+(?:\w+\s+){0,2}?(?:to\s+|in\s+)?(?:be\s+)?(?:include|including|included|register|registering|registered|enrol\w*|recruit\w*|accru\w*|randomi[sz]\w*)\b|\b(?:dif+\w*cult\w*|trouble|hard|problems?)\s+(?:\w+\s+){0,2}?(?:to\s+|in\s+)?(?:find|finding|identify|identifying|locate|locating)\s+(?:\w+\s+){0,2}(?:patients?|participants?|subjects?|volunteers?|candidates?)\b/),
      rule(/\boverestimat\w*\s+(?:\w+\s+){0,3}?(?:pool|number|population|patients?|participants?|prevalence)\b|\bdeclined\s+(?:to\s+)?participat\w*|\b(?:did\s+not|failed\s+to|do\s+not|does\s+not|could\s+not)\s+meet\s+(?:the\s+)?(?:eligibility|inclusion|entry|study\s+entry)\s+criteria\b/),
      // None could be found, whatever the status: an attempt that produced no one.
      rule(/\bno\s+(?:suitable|adequate|sufficient)\s+(?:enrol\w*|accru\w*|recruit\w*|inclusions?|patients?|participants?|subjects?|candidates?)\b|\b(?:no|zero|0)\s+(?:(?:eligible|suitable|new)\s+)?(?:participants?|patients?|subjects?|volunteers?|one|individuals?|people|cases?)\s+could\s+be\s+(?:enrol\w*|accru\w*|recruit\w*|randomi[sz]\w*|found|identified|included)\b|\bno\s+(?:(?:eligible|suitable)\s+)?(?:patients?|participants?|subjects?|volunteers?|candidates?)\s+(?:available|with\s+(?:the\s+)?inclusion|meeting|met|meet|fulfill\w*|found|identified)\b/),
      rule(/\b(?:low|lack\s+of|insufficient|limited|poor|no)\s+(?:\w+\s+)?interest\s+(?:by|from|of|among)\s+(?:the\s+)?(?:\w+\s+)?(?:participants?|patients?|subjects?|volunteers?|families|parents)\b|\b(?:patient|participant|subject|volunteer)s?'?\s+(?:interest|disinterest|reluctance|unwillingness|refusal)\b|\bdisinterest\b/),
      rule(/\b(?:patient|participant|subject|enrol\w*|accru\w*|recruit\w*|inclusion)\s+(?:targets?|goals?|numbers?|objectives?)\s+(?:could\s+not\s+be|was\s+not|were\s+not|not|has\s+not\s+been|had\s+not\s+been|cannot\s+be)\s+(?:reached|met|achieved|attained)\b|\btarget\s+(?:number|sample\s+size|enrol\w*|accru\w*)\b(?:\s+[\w-]+){0,3}?\s+(?:was\s+|were\s+|could\s+not\s+be\s+|has\s+not\s+been\s+)?not\s+(?:reached|met|achieved)\b|\bsample\s+size\b(?:\s+[\w/-]+){0,8}?\s+(?:was\s+|were\s+|could\s+not\s+be\s+|has\s+not\s+been\s+)?not\s+(?:reached|met|achieved|attained)\b|\bsample\s+size\s+(?:was\s+)?(?:too\s+small|insufficient)\b|\bshort\s+of\s+(?:the\s+|its\s+)?(?:\w+\s+)?(?:enrol\w*|accru\w*|recruit\w*)\s+(?:target|goal)s?\b|<\s*\d+\s*%\s*(?:of\s+(?:the\s+)?(?:\w+\s+)?)?(?:accru\w*|enrol\w*|participation|recruit\w*)/),
      // Zero enrollment, in a trial that is not WITHDRAWN: it tried to enroll and enrolled no one.
      rule(/\b(?:no|zero|0)\s+(?:(?:eligible|suitable|new|further|additional)\s+)?(?:participants?|patients?|subjects?|volunteers?|one|individuals?|people|cases?)\s+(?:(?:were|was|have\s+been|has\s+been|had\s+been|could\s+be|got|being)\s+)?(?:enrol\w*|accru\w*|recruit\w*|randomi[sz]\w*|consent\w*|screen\w*|identified|found|included)\b|\bno\s+(?:enrol\w*|accru\w*|recruit\w*|inclusions?)\b|\b(?:zero|0)\s+(?:enrol\w*|accru\w*)\b/, {
        statusNotIn: ["WITHDRAWN"],
      }),
    ],
  },
  {
    id: "external_evidence",
    label: "Outside evidence or landscape",
    description:
      "Evidence or events from outside the trial: results of other studies, a new standard of care or guideline, a " +
      "competing approval, or a changed treatment landscape.",
    rules: [
      rule(/\b(?:new|emerging|recent|updated|available|external|published|emergent)\s+(?:(?:efficacy|safety|clinical|scientific)\s+)?(?:data|evidence|information|findings|results|literature|guidelines?)\b/),
      rule(/\bresults?\s+(?:of|from|in)\s+(?:an?\s*other|other|similar|related|parallel|external|a\s+(?:separate|different|similar|related|parallel|larger|pivotal|phase))\b/),
      rule(/\b(?:other|another|similar|related|parallel|competing|concurrent\w*|pivotal|parent|sister|companion|larger)\s+(?:(?:phase\s+\S+|clinical|ongoing|large|randomi[sz]ed)\s+)?(?:stud(?:y|ies)|trials?|programs?|programmes?)\b/),
      rule(/\bstandard\s+of\s+care\b|\bstandard\s+(?:\w+\s+)?(?:therapy|therapies|treatments?|practice|regimens?)\b|\b(?:treatment|therapeutic|competitive|clinical)\s+landscape\b|\blandscape\b|\bguidelines?\b|\bsuperseded\b|\bobsolete\b/),
      rule(/\bcompetit\w*|\bcompeting\s+(?:product|drug|therap\w*|treatment)s?\b/),
      rule(/\b(?:was|were|has\s+been|have\s+been|became|become|recently|now|being)\s+(?:fda[\s-])?(?:approved|commercially\s+available|marketed|launched)\b|\bapproval\s+of\s+(?:a|an|another|other|the\s+(?:new|competing))\b/),
      rule(/\b(?:no\s+longer|less)\s+(?:scientifically\s+|clinically\s+)?relevant\b|\boutdated\b|\b(?:recommendations?|practice|treatment\s+paradigm|care)\s+(?:\w+\s+){0,4}?(?:has|have|had)\s+changed\b|\bchanges?\s+(?:of|in)\s+(?:the\s+)?standard\b|\bprogress\s+in\s+(?:clinical\s+)?(?:practice|care|treatment)\b|\bhas\s+become\s+(?:routine|standard|the\s+standard)\b/),
      rule(/\b(?:former|previous|prior|earlier)\s+(?:(?:clinical|phase\s+\S+|pivotal|similar|related|published|randomi[sz]ed)\s+)?(?:stud(?:y|ies)|trials?|results?|data|findings)\b|\bresults?\s+(?:of|from)\s+(?:the\s+|a\s+)?(?!this\b|present\b|current\b|our\b)[a-z0-9-]+\s+(?:phase\s+\w+\s+)?(?:stud(?:y|ies)|trials?|programs?)\b/),
      rule(/\b(?:another|new|alternative|other)\s+(?:\w+\s+)?(?:treatments?|therap(?:y|ies)|drugs?|options?)\b(?:\s+\w+){0,3}?\s+(?:found|shown|proven|approved|became|caused|is\s+now|has\s+become)\b/),
    ],
  },
  {
    id: "funding",
    label: "Funding",
    description: "Lack or loss of funding, budget or financial support.",
    rules: [
      rule(/\bfund(?:s|ed|ing|er|ers)?\b|\bunfunded\b|\bdefund\w*|\bfinanc\w*|\bbudget\w*|\bgrants?\b|\bmoney\b|\bcosts?\b|\bcostly\b|\bexpens\w*/),
      rule(/\b(?:withdr[ae]w\w*|loss\s+of|lost|end(?:ed)?\s+of|no\s+longer\s+(?:has|have|had))\s+(?:the\s+)?(?:financial\s+)?(?:support|sponsorship)\b|\b(?:could|can|would|will)\s+no\s+longer\s+(?:financially\s+)?support\b/),
    ],
  },
  {
    id: "investigator_site",
    label: "Investigator or site",
    description:
      "The principal investigator left, retired, died or decided to stop; a site closed or dropped out; or study staff " +
      "were lost.",
    rules: [
      rule(/\bpi\b|\bprincipal\s+investigator\b|\bprinciple\s+investigator\b|\bprimary\s+investigator\b|\bsub-?investigator\b|\bstudy\s+(?:director|chair|doctor|physician)\b/),
      rule(/\binvestigators?\b(?![\s-]+(?:initiated|sponsored|led|driven))/),
      rule(/\bsites?\s+(?:closed|closure|closing|withdr\w*|terminated|discontinued|no\s+longer|dropped|left|not\s+able|unable|could\s+not|did\s+not|decided|declined)\b|\bclosure\s+of\s+(?:the\s+)?(?:study\s+|clinical\s+|participating\s+)?(?:sites?|centers?|centres?|clinics?|units?|departments?|hospitals?)\b/),
      rule(/\bstaff\w*\b|\bpersonnel\b|\bcoordinators?\b|\bstudy\s+team\b|\bresearch\s+team\b|\bteam\s+(?:left|changes?)\b/),
      rule(/\bleft\s+(?:the\s+|his\s+|her\s+|their\s+)?(?:institution|university|hospital|center|centre|company|site|practice|organi[sz]ation|department|country|area|state|clinic)\b|\bretire\w*|\brelocat\w*|\bmoved\s+(?:to\s+)?(?:another|a\s+different|out|away)\b|\bleave\s+of\s+absence\b|\bmaternity\s+leave\b|\bpassed\s+away\b|\bno\s+longer\s+(?:at|with|employed)\b/),
      rule(/\b(?:phd|doctoral|graduate|master'?s?)\s+(?:student|candidate)s?\b|\bresearchers?\s+(?:\w+\s+)?(?:left|moved|retired|relocated|no\s+longer|(?:(?:was|were|is|are)\s+)?unable\s+to\s+continue|could\s+not\s+continue|cannot\s+continue|decided)\b|\bwork\s+commitments?\b|\bteam\s+(?:has\s+)?changed\b|\bnew\s+team\b|\bcoordinating\s+(?:site|cent(?:er|re))\b|\bthesis\b|\bspecialt(?:y|ies)\b(?:\s+\w+){0,4}?\s+(?:no\s+longer|decided|withdrew|declined)\b|\b(?:issues?|problems?)\s+(?:in|at|with)\s+(?:the\s+)?(?:study\s+)?(?:sites?|cent(?:er|re)s?|hospitals?|clinics?)\b/),
    ],
  },
  {
    id: "design_operational",
    label: "Design, feasibility or operations",
    description: "Problems with the study design or protocol, feasibility, logistics, resources, data or technical issues.",
    rules: [
      rule(/\bdesign\w*\b|\bprotocol\s+(?:change|amendment|revision|issue|problem|deviation|modification|complexit\w*|redesign|update)s?\b|\bfeasib\w*|\blogistic\w*|\boperational\w*|\btechnical\w*|\bresources?\b|\bmethodolog\w*|\bpharmacokinetic\s+variab\w*|\bpk\s+variab\w*|\bassays?\b|\bequipment\b|\bdevice\s+(?:issue|malfunction|problem|failure)s?\b|\bdata\s+(?:quality|integrity|management)\b|\bvendors?\b|\bcro\b|\bcapacity\b|\binfrastructure\b|\bcomplexity\b/),
      rule(/\bprotocol\b(?:\s+\w+){0,3}?\s+(?:changed|modified|amended|revised|rewritten|redesigned|(?:being|to\s+be|will\s+be|needed\s+to\s+be|needs\s+to\s+be)\s+(?:changed|modified|amended|revised|rewritten))\b|\b(?:modifications?|changes?|revisions?)\s+(?:\w+\s+){0,3}?(?:to|in|of)\s+(?:the\s+)?(?:[\w-]+\s+){0,2}?protocol\b|\bamendments?\b|\bre-?design\w*|\bredevelop\w*|\b(?:new|revised|modified|amended|updated)\s+protocol\b|\bicf\b|\binformed\s+consent\s+(?:form|document)s?\b/),
      rule(/(?<!\badverse\s)\bevent\s+rates?\b|\bunderpowered\b|\b(?:insufficient|inadequate|lack\s+of|low|reduced|limited|loss\s+of)\s+(?:\w+\s+)?(?:statistical\s+)?power\b|\bstatistical\s+power\b(?:\s+[\w-]+){0,4}?\s+(?:cannot|could\s+not|would\s+not|will\s+not|not)\b|\b(?:not|never|unable\s+to)\s+(?:\w+\s+){0,2}(?:achieve|reach|obtain|attain|meet)\s+(?:the\s+)?(?:adequate\s+|sufficient\s+|required\s+)?(?:statistical\s+)?power\b|\bunblinding\b(?!\s+of\s+(?:the\s+)?(?:\w+\s+)?(?:analys\w*|data|results?))|\b(?:accidental|inadvertent|premature|unplanned|unintentional|unintended|potential|possible)\s+unblind\w*|\breproducib\w*|\brepaired\b|\bmalfunction\w*|\binsufficient\s+(?:biological\s+)?(?:material|samples?|specimens?|tissue)\b/),
    ],
  },
  {
    id: "objectives_met",
    label: "Objectives met or enough data",
    description:
      "The study no longer needed to continue: it met its objectives, completed as planned, or already had enough " +
      "participants or data.",
    rules: [
      rule(/\b(?:sufficient|suffici[ae]nt|enough|adequate)\s+(?:\w+\s+)?(?:data|information|evidence|inclusions?|case\s?load|cases|participants?|patients?|subjects?|material|samples?|specimens?)\b|\b(?:recruitment|enrol+ment|accrual|inclusions?)\s+(?:was\s+|is\s+|were\s+)?suffici[ae]nt\b/, {
        plainNegation: true,
        unlessPrefix: SHORTFALL_PREFIX,
      }),
      rule(/\bdata\b(?:\s+(?!not\b|no\b|never\b)\w+){0,4}?\s+(?:was\s+|were\s+|is\s+|are\s+)?sufficient\b/, { plainNegation: true }),
      rule(/\b(?:study\s+|primary\s+|overall\s+|program\s+|main\s+)?objectives?\b(?:\s+(?!not\b|no\b|never\b|cannot\b|could\b)\w+){0,3}?\s+(?:(?:was|were|has\s+been|have\s+been|had\s+been)\s+)?(?:met|achieved|reached|fulfilled|accomplished|completed)\b|\bcompletion\s+of\s+(?:the\s+)?(?:\w+\s+){0,2}objectives?\b/, {
        plainNegation: true,
      }),
      rule(/\b(?:required|planned|target(?:ed)?|necessary|needed)\s+(?:number\s+of\s+)?(?:subjects?|patients?|participants?|sample\s+size)\b(?:\s+(?:was|were|has\s+been|have\s+been|had\s+been))?\s+(?:enrolled|reached|achieved|recruited|accrued|included|met)\b|\b(?:enrol+ment|recruitment|accrual)\s+(?:completion|(?:was|is|has\s+been|had\s+been)\s+complete[d]?|completed)\b|\bno\s+(?:further|additional|more)\s+(?:patients?|participants?|subjects?|enrol\w*|recruit\w*|accru\w*)\s+(?:(?:are|were|was|is|will\s+be)\s+)?(?:required|needed|necessary)\b|\b(?:additional|further)\s+(?:enrol\w*|recruit\w*|accru\w*|patients?|participants?)\s+(?:(?:is|was|were|are)\s+)?not\s+(?:needed|required|necessary)\b/, {
        plainNegation: true,
        unlessPrefix: /\b(?:before|prior\s+to|until|pending)\s+(?:[\w-]+\s+){0,3}$/,
      }),
      rule(/\b(?:study|trial|analysis|follow[\s-]?up)\s+(?:(?:was|has\s+been|had\s+been|is)\s+)?completed\b|\bcompleted\s+(?:as\s+planned|per\s+protocol|according\s+to\s+(?:the\s+)?protocol)\b/, {
        plainNegation: true,
        unlessPrefix: /\b(?:phase|part|stage|cohort|arm|portion|period)\s+[\w/-]+\s+(?:[\w-]+\s+)?$|\b(?:before|prior\s+to|until|pending|without)\s+(?:the\s+|its\s+)?$/,
      }),
    ],
  },
  {
    id: "monitoring_committee",
    label: "Monitoring committee",
    description:
      "An oversight committee recommended or decided the stop: a data monitoring committee (DSMB, DMC or IDMC), a " +
      "safety or scientific review committee, a protocol review and monitoring committee, or a steering committee. " +
      "Any grounds the text states carry their own codes.",
    rules: [
      rule(/\bdsmb\b|\bdsmc\b|\bi?dmc\b|\bdata\s+(?:and\s+)?(?:safety\s+)?monitoring\s+(?:board|committee)\b|\b(?:independent\s+)?(?:data\s+)?monitoring\s+committee\b|\b(?:safety|scientific|data)\s+review\s+committee\b|\bprotocol\s+review\s+(?:and\s+)?monitoring\s+committee\b|\bprmc\b|\bsteering\s+committee\b|\btsc\b|\bsrc\b/),
    ],
  },
  {
    id: "sponsor_business",
    label: "Sponsor or business decision",
    description:
      "A sponsor or company decision: strategy or portfolio prioritisation, commercial reasons, an acquisition, merger, " +
      "licensing change or company closure, or an administrative or organisational reason.",
    rules: [
      // A strategy is a business reason unless it is a method of the trial itself ("recruitment
      // strategies", "risk-minimization strategies", "alternate strategies").
      rule(/\bstrateg\w*/, {
        unlessPrefix: /\b(?:risk[\s-]+minimi[sz]ation|minimi[sz]ation|mitigation|recruitment|recruiting|enrol+ment|accrual|retention|screening|treatment|therapeutic|dosing|dose|alternate|alternative|surgical|imaging|management|testing|sampling)\s+$/,
      }),
      rule(/\bbusiness\w*\b|\bportfolio\b|\b(?:re-?)?prioriti[sz]\w*|\bpriorit(?:y|ies)\b|\bpipeline\b|\bcommercial\w*|\bmarket\s+(?:conditions?|considerations?|reasons?|environment|dynamics|potential|opportunit\w*)\b|\bcorporate\b|\bacqui(?:red|sition|sitions)\b|\bmerger\b|\bmerged\b|\blicens\w*\s+(?:agreement|rights|deal|partner\w*)\b|\bpartnership\b/),
      rule(/\bsponsor(?:'s)?\s+(?:(?:has|had|have)\s+)?(?:\w+ly\s+)?(?:decision|decided|discretion|request|requested|choice|withdr\w*|terminat\w*|stopped|chose|elected|discontinu\w*|determined|found|concluded|considered|recommend\w*|is\s+closing|closed|pulled)\b|\bsponsor\s+(?:has|had)\s+no\s+(?:further|longer)\b|\bdecision\s+(?:of|by|from)\s+(?:the\s+)?(?:sponsor|company)\b|\b(?:terminated|stopped|withdrawn|discontinued|closed|ended|halted|suspended|cancel+ed)\s+(?:\w+\s+)?by\s+(?:the\s+)?(?:sponsor|company)\b|\bper\s+(?:the\s+)?sponsor\b|\b(?:company|management)(?:'s)?\s+(?:decision|decided|discretion|chose)\b|\bsponsor-?\s?decision\b/),
      rule(/\b(?:development|clinical\s+development|research)\s+(?:program\w*|plans?|strategy)\b|\bdiscontinu\w*\s+(?:the\s+|further\s+)?(?:clinical\s+)?development\b|\bno\s+longer\s+(?:pursuing|developing|pursue|develop)\b|\b(?:development|program|programme)\s+(?:was\s+|has\s+been\s+)?(?:discontinued|stopped|terminated|halted|ended|cancel+ed)\b|\b(?:stop|stopped|stopping|halt|halted|halting|end|ended|ending|cease|ceased|ceasing|terminate|terminated|terminating|discontinue|discontinued|discontinuing|abandon\w*)\s+(?:(?:the|further|all|clinical|its|their|[\w-]+)\s+){0,2}?devel\w*|\bdevel\w*\s+of\s+(?:[\w-]+\s+){0,3}(?:was\s+|has\s+been\s+|is\s+|had\s+been\s+)?(?:discontinued|stopped|terminated|halted|ended|cancel+ed|abandoned)\b|\b(?:clinical\s+)?(?:development\s+)?(?:program|programme)\b(?:\s+[\w-]+){0,8}?\s+(?:was|were|has\s+been|had\s+been|is\s+being)\s+(?:discontinued|stopped|terminated|halted|ended|cancel+ed)\b|\btermination\s+of\s+(?:the\s+)?(?:clinical\s+)?(?:development\s+)?(?:program|programme)s?\b|\b(?:not\s+to|to\s+not)\s+(?:move\s+forward|proceed|continue|pursue)\s+with\s+(?:the\s+)?(?:[\w-]+\s+)?(?:program|programme|development|compound|asset|product)\b/),
      rule(/\b(?:decided|decision|chose|elected)\s+(?:was\s+made\s+)?not\s+to\s+(?:pursue|continue)\s+(?:(?:the|any|further|its|ongoing|continued|clinical)\s+){0,3}(?:development|program\w*)\b/),
      rule(/\bcompany\s+(?:focus|goals?|priorit\w*|plans?|direction|reorgani\w*|restructur\w*|polic(?:y|ies))\b|\b(?:redirection|realignment|reorgani[sz]ation|restructuring)\s+of\s+(?:the\s+)?(?:company|corporate|business|sponsor)\b|\bfocus\s+(?:has\s+)?(?:shifted|changed)\b|\b(?:scientific|sponsor|company|commercial|corporate)\s+interest\b|\b(?:project|program|programme|pipeline|r&d|research\s+and\s+development)\s+(?:adjustment|change|re-?prioriti\w*|realignment|reorgani\w*|restructur\w*)s?\b|\bchange\s+(?:of|in)\s+(?:the\s+)?(?:trial\s+|study\s+)?sponsor\w*|\b(?:another|different|new)\s+spons[eo]r\b|\bw\w{1,3}drawal\s+of\s+(?:the\s+)?sponsor\b|\bp[eu]rsu\w*\s+(?:other|another|different|a\s+(?:new|different|larger)|larger)\b|\bchang\w*\s+(?:the\s+)?indication\b/),
      rule(/\bcompany\s+(?:dissolved|closed|closing|ceased|bankrupt\w*|shut\w*|went\s+out)\b|\bbankrupt\w*|\binsolven\w*|\bliquidat\w*|\bceased\s+operations\b|\bout\s+of\s+business\b|\borgani[sz]ational\b|\badministrative\b|\bbusiness\s+objectives\b/),
    ],
  },
  {
    id: "not_started",
    label: "Never started",
    description:
      "The text says only that the study never started, opened or enrolled anyone; for a WITHDRAWN trial, which by " +
      "definition enrolled no one, a statement that no one enrolled is coded here.",
    rules: [
      rule(/\bnever\s+(?:been\s+)?(?:started|began|begun|opened|initiated|activated|commenced|enrolled|implemented|launched|conducted|undertaken)\b|\bnot\s+(?:been\s+|yet\s+)?(?:started|initiated|opened|activated|commenced|begun|implemented|launched|conducted|undertaken)\b|\b(?:did|do|does|will)\s+not\s+(?:start|open|begin|commence|initiate|activate|proceed|go\s+ahead)\b|\b(?:before|prior\s+to)\s+(?:any\s+|the\s+first\s+)?(?:enrol\w*|recruit\w*|start\w*|initiat\w*|activation|launch\w*|open\w*|accrual)\b|\b(?:decided|chose|elected|decision)\s+(?:was\s+made\s+)?not\s+to\s+(?:open|start|initiate|activate|proceed|begin|launch|conduct|move\s+forward|go\s+ahead|run)\b/),
      rule(/\b(?:no|zero|0)\s+(?:(?:eligible|suitable)\s+)?(?:participants?|patients?|subjects?|volunteers?|one|individuals?|people)\s+(?:(?:were|was|have\s+been|has\s+been|had\s+been|got|being)\s+)?(?:enrol\w*|accru\w*|recruit\w*|randomi[sz]\w*|consent\w*|screen\w*|included)\b|\bno\s+(?:enrol\w*|accru\w*|recruit\w*|inclusions?)\b|\b(?:zero|0)\s+(?:enrol\w*|accru\w*)\b|\bdid\s+not\s+(?:enrol|recruit|accru)\w*/, {
        statusIn: ["WITHDRAWN"],
      }),
    ],
  },
].map((c) => Object.freeze({ ...c, rules: Object.freeze(c.rules) })));

const CATEGORY_IDS = Object.freeze(CATEGORIES.map((c) => c.id));

// Fold the registry's typography, markdown escapes ("\[PI\]", "R \& D") and contractions ("wasn't")
// so the rules read words, then lower-case. The feed itself keeps the sponsor's text as published;
// this copy is only matched.
function normalizeReason(text) {
  return String(text == null ? "" : text)
    .replace(/\\([\\[\]()&*_#+.!`{}<>|-])/g, "$1")
    // A one-word parenthesis is part of its phrase ("Primary (safety) endpoint reached"), so it must
    // not split the clause.
    .replace(/\(\s*([A-Za-z][\w-]*)\s*\)/g, " $1 ")
    .replace(SINGLE_QUOTES, "'")
    .replace(DOUBLE_QUOTES, '"')
    .replace(DASHES, "-")
    .replace(NBSP, " ")
    .toLowerCase()
    .replace(/\bp\.\s?i\b\.?/g, "pi")
    .replace(/\bcan't\b/g, "cannot")
    .replace(/\bwon't\b/g, "will not")
    .replace(/n't\b/g, " not")
    .replace(/\s+/g, " ")
    .trim();
}

// Clauses are the scope of a negation: "Not due to safety but due to a lack of efficacy" denies
// safety and asserts efficacy. Split on sentence punctuation, brackets and contrastive conjunctions.
// A full stop before a number is not a sentence end ("Gr. 3/4 AEs", "2.5 mg", "Section 4.4"), so a
// negation is not cut off from the list it governs.
function splitClauses(text) {
  return text
    .split(/[;:!?()[\]{}]+|\.+(?!\s*\d)|\s(?:but|however|although|though|whereas|instead|yet)\s/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function disclaimed(clause, match, r) {
  const before = clause.slice(0, match.index);
  const after = clause.slice(match.index + match[0].length);
  if (attributionDisclaimed(before)) return true;
  if (r.plainNegation && plainNegated(before)) return true;
  for (const suffix of r.unlessSuffix || []) {
    if (!suffix.test(after)) continue;
    // A concern suffix disclaims only when a "no" opened the phrase ("no … efficacy concerns"), and an
    // outreach suffix only after "response" ("poor response to recruitment"; a "benefit to
    // participants" is still a benefit). The other suffixes disclaim on their own ("safety follow-up").
    if (suffix === OUTREACH_SUFFIX && !/respons\w*$/.test(match[0])) continue;
    if (suffix !== CONCERN_SUFFIX || /\bno\b/.test(before) || /^no\b/.test(match[0])) return true;
  }
  if (r.unlessPrefix && r.unlessPrefix.test(before)) return true;
  return false;
}

function firstMatch(r, clauses, status) {
  if (r.statusIn && !r.statusIn.includes(status)) return null;
  if (r.statusNotIn && r.statusNotIn.includes(status)) return null;
  for (const clause of clauses) {
    if (r.unlessClause && r.unlessClause.test(clause)) continue;
    for (const m of clause.matchAll(r.re)) {
      if (!disclaimed(clause, m, r)) return { text: m[0], clause };
    }
  }
  return null;
}

function prepare(whyStopped, opts) {
  return {
    status: String((opts && opts.status) || "").trim().toUpperCase(),
    text: normalizeReason(whyStopped),
  };
}

// classifyStopReason(whyStopped, { status }) -> { category, categories, version }
//   status: the trial's overallStatus (TERMINATED / WITHDRAWN / SUSPENDED). It matters for one rule
//   only: "no participants enrolled" is a recruitment failure for a trial that tried to enroll, and a
//   restatement of the status for a WITHDRAWN one.
function classifyStopReason(whyStopped, opts = {}) {
  const { status, text } = prepare(whyStopped, opts);
  if (!text) return Object.freeze({ category: NOT_STATED, categories: Object.freeze([]), version: STOP_REASON_RULES_VERSION });
  const clauses = splitClauses(text);
  const categories = CATEGORIES
    .filter((c) => c.rules.some((r) => firstMatch(r, clauses, status)))
    .map((c) => c.id);
  return Object.freeze({
    category: categories.length ? categories[0] : UNCLASSIFIED,
    categories: Object.freeze(categories),
    version: STOP_REASON_RULES_VERSION,
  });
}

// For review and tests: which rule of each matched category fired, on what text.
function explainStopReason(whyStopped, opts = {}) {
  const { status, text } = prepare(whyStopped, opts);
  const clauses = splitClauses(text);
  const out = [];
  for (const c of CATEGORIES) {
    c.rules.some((r, index) => {
      const m = firstMatch(r, clauses, status);
      if (m) out.push({ category: c.id, rule: index, matched: m.text, clause: m.clause });
      return Boolean(m);
    });
  }
  return out;
}

module.exports = {
  classifyStopReason,
  explainStopReason,
  normalizeReason,
  splitClauses,
  STOP_REASON_RULES_VERSION,
  STOP_REASON_CATEGORIES: CATEGORIES.map(({ id, label, description }) => Object.freeze({ id, label, description })),
  CATEGORY_IDS,
  NOT_STATED,
  UNCLASSIFIED,
};
