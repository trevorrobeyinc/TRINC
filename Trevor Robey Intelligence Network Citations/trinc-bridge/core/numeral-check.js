"use strict";

// numeral-check.js — does a count the report states about its trial cohort match the count computed
// from the registry records (fact-compiler.js)? Phase 1, "Computed numbers" (2026-12-08;
// product-strategy/engine-blueprint-2026-12.md §5).
//
// Run #7 (ALS, 2026-11-04) shipped "14 of 20 trials" using ALSFRS-R, twice; its own records say 9. This
// module finds the counts the shipped sections state and compares each with the fact table. A
// disagreement becomes the manifest flag `numeral_mismatch` (so the decision is DELIVER_WITH_FLAGS) and
// an inline mark after the count, "[NUMBER MISMATCH: registry records show 9 of 20 — primary outcome
// names ALSFRS-R]". The model's text is never rewritten. Every new check flags first; whether it ever
// blocks is the operator's decision (blueprint §3).
//
// Deliberately conservative, like citation-attribution.js: a false alarm costs the reader's trust in the
// true ones. A statement is judged only when every rule below holds; otherwise it is listed as not
// checked, with a reason, and never flagged.
//   - Its form is "N of M", "N/M" or "N% of … trials", and the word after it is a trial noun, a verb or
//     punctuation ("14 of 20 trials", "(4/20)"), never a unit ("39/78 weeks", "5 of 20 patients").
//   - Its denominator is one the cohort has: every row, executed rows, rows reporting the field, or the
//     eligible total. A percentage is compared with every such frame. Any other denominator means the
//     statement is about something else, and it is not counted as a cohort statement at all.
//   - Its wording names exactly one thing the table counts: the nearest concept in the same clause, at
//     least 25 characters nearer than any other concept, with one value (a second value of the same
//     field must be at least 12 characters farther). Allocation, model and masking named together are
//     one design. The eligible-total statement ("20 of 64 eligible") is judged only when nothing else is
//     named beside it.
//   - An endpoint counts only with "primary", "endpoint" or "outcome" in the clause and no "secondary".
//   - Nothing qualifies it beyond what the table counts ("TEAE-only"), no field narrows its denominator
//     ("12 of 15 randomized trials"), and its sentence is not about stopped trials (the graveyard memo's
//     population, not this cohort).
//   - A phrase with two common readings ("double-blind": at least double; "Phase 3": with or without
//     Phase 2/3) is consistent when either reading's count matches.
// The engine's own marks are removed before reading, so a re-run reads the text as the model wrote it.

const fs = require("node:fs");
const path = require("node:path");
const { MARK_SOURCE } = require("./citation-extractor.js");
const { isDeskAuthoredSubtask } = require("./citation-gate.js");
const { countCriterion, criteriaLabel, familyPatterns } = require("./fact-compiler.js");

const MARK = "[NUMBER MISMATCH";
const ENGINE_MARKS = new RegExp(String.raw`[ \t]*${MARK_SOURCE}`, "g");

const LEFT_CHARS = 100;
const RIGHT_CHARS = 60;
const CONCEPT_MARGIN = 25;
const VALUE_MARGIN = 12;

// ── Statements ───────────────────────────────────────────────────────────────────────────────────────
const OF_FORM = /(?<![\w.,/-])(\d{1,4})\s+(?:out\s+)?of\s+(?:the\s+|all\s+|these\s+|those\s+)?(\d{1,4})(?![\w%/]|\.\d)/g;
const SLASH_FORM = /(?<![\w.,/-])(\d{1,4})\s?\/\s?(\d{1,4})(?![\w%/]|\.\d)/g;
const COHORT_NOUN_SOURCE = String.raw`(?:trials?|programs?|programmes?|records?|studies|study|comparators?|registrations?|protocols?|NCTs|cohort)`;
const PERCENT_FORM = new RegExp(
  String.raw`(?<![\w.,/-])(\d{1,3}(?:\.\d+)?)\s?%\s+of\s+(?:the\s+|all\s+|these\s+|those\s+)?((?:[A-Za-z][\w-]*\s+){0,3}?)${COHORT_NOUN_SOURCE}\b`,
  "gi"
);

const COHORT_NOUNS = new Set([
  "trial", "trials", "program", "programs", "programme", "programmes", "record", "records", "study", "studies",
  "comparator", "comparators", "registration", "registrations", "nct", "ncts", "protocol", "protocols", "cohort"
]);
const NON_COHORT_NOUNS = new Set([
  "patient", "patients", "participant", "participants", "subject", "subjects", "people", "persons", "individuals",
  "adults", "children", "men", "women", "volunteers", "cases", "deaths", "events", "responders",
  "week", "weeks", "month", "months", "day", "days", "year", "years", "hour", "hours", "minutes",
  "dose", "doses", "site", "sites", "center", "centers", "centre", "centres", "countries",
  "arm", "arms", "group", "groups", "mg", "kg", "ml", "g",
  "paper", "papers", "article", "articles", "publication", "publications", "abstract", "abstracts", "review", "reviews",
  "compound", "compounds", "drug", "drugs", "target", "targets", "gene", "genes", "protein", "proteins",
  "variant", "variants", "mutation", "mutations", "cell", "cells", "sample", "samples",
  "endpoint", "endpoints", "outcome", "outcomes", "measure", "measures", "item", "items", "point", "points",
  "domain", "domains", "visit", "visits", "criteria", "criterion"
]);
// A verb right after the number phrase: "14 of 20 use ALSFRS-R", "12 of 20 are randomized".
const CONNECTORS = new Set([
  "use", "uses", "used", "using", "are", "were", "is", "was", "be", "report", "reports", "reported", "in", "with", "as",
  "include", "includes", "included", "including", "enrolled", "enroll", "enrol", "sponsored", "and", "or", "have", "has",
  "had", "list", "lists", "listed", "name", "names", "named", "specify", "specifies", "specified", "carry", "carries",
  "show", "shows", "showed", "adopt", "adopted", "employ", "employs", "employed", "rely", "relies", "measure",
  "measured", "assess", "assessed", "define", "defined"
]);
const TOKEN = /[A-Za-z][A-Za-z0-9'’-]*|\d+(?:[.,]\d+)?|[^\sA-Za-z\d*_`]/g;
const PUNCT = /^[^\sA-Za-z\d]$/;

// Is the number phrase a count of trials? Returns { npEnd } (the end of its noun phrase, "of 64
// eligible registered programs", or null when none) or null to reject it.
function cohortPhrase(clean, end) {
  const after = clean.slice(end, end + 140);
  const tokens = [...after.matchAll(TOKEN)];
  if (tokens.length === 0) return { npEnd: null };
  for (let i = 0; i < Math.min(tokens.length, 5); i++) {
    const t = tokens[i][0];
    if (PUNCT.test(t)) break;
    const w = t.toLowerCase();
    if (COHORT_NOUNS.has(w)) return { npEnd: end + tokens[i].index + t.length };
    if (NON_COHORT_NOUNS.has(w)) return null;
    if (CONNECTORS.has(w)) return { npEnd: i === 0 ? null : end + tokens[i - 1].index + tokens[i - 1][0].length };
  }
  return PUNCT.test(tokens[0][0]) ? { npEnd: null } : null;
}

function findStatements(clean) {
  const raw = [];
  for (const m of clean.matchAll(OF_FORM)) raw.push({ start: m.index, end: m.index + m[0].length, form: "of", n: Number(m[1]), m: Number(m[2]) });
  for (const m of clean.matchAll(SLASH_FORM)) {
    if (/phase\s*$/i.test(clean.slice(Math.max(0, m.index - 8), m.index))) continue; // "Phase 2/3"
    raw.push({ start: m.index, end: m.index + m[0].length, form: "slash", n: Number(m[1]), m: Number(m[2]) });
  }
  for (const m of clean.matchAll(PERCENT_FORM)) {
    const numberEnd = m.index + m[1].length;
    const pctEnd = clean.indexOf("%", numberEnd) + 1;
    raw.push({ start: m.index, end: pctEnd, npEnd: m.index + m[0].length, form: "percent", pct: Number(m[1]) });
  }
  return raw.sort((a, b) => a.start - b.start);
}

// ── Concepts ─────────────────────────────────────────────────────────────────────────────────────────
// A registry token as models copy it: "ACTIVE_NOT_RECRUITING", "ACTIVE\_NOT\_RECRUITING", "ACTIVE NOT RECRUITING".
function token(word) {
  return new RegExp(String.raw`\b${word.split("_").join(String.raw`(?:\\?_|\s+)`)}\b`, "g");
}

const nonIndustry = (table) => {
  const classes = new Set((table.rows || []).map((r) => r.sponsor_class).filter((v) => v && v !== "INDUSTRY"));
  return [...classes].sort();
};

// group: concepts of one group compete as one reading; dim: the registry field; readings: the criteria a
// phrase can mean, the first being the one a mark names.
const STRUCTURE_CONCEPTS = [
  { group: "phase", dim: "phase", key: "PHASE2/PHASE3", res: [/\bphase\s*(?:2b?|iib?)\s*(?:\/|[-–]|\s(?:and|or|to)\s)\s*(?:phase\s*)?(?:3|iii)\b/gi], readings: () => [{ phase: ["PHASE2/PHASE3"] }] },
  { group: "phase", dim: "phase", key: "PHASE3", res: [/(?<![/–-]\s*)\bphase\s*(?:3|iii)\b(?!\s*(?:\/|[-–])\s*(?:phase\s*)?(?:\d|ii))/gi], readings: () => [{ phase: ["PHASE3"] }, { phase: ["PHASE3", "PHASE2/PHASE3"] }] },

  { group: "status", dim: "status", key: "ACTIVE_NOT_RECRUITING", res: [/\bACTIVE(?:\\?_|,?\s+)NOT(?:\\?_|\s+)RECRUITING\b/g, /\bactive,?\s+(?:but\s+)?not\s+recruiting\b/gi], readings: () => [{ status: ["ACTIVE_NOT_RECRUITING"] }] },
  { group: "status", dim: "status", key: "RECRUITING", res: [/(?<!NOT(?:\\?_|\s))(?<!YET(?:\\?_|\s))\bRECRUITING\b/g, /\b(?:actively|currently|still|now)\s+recruiting\b/gi], readings: () => [{ status: ["RECRUITING"] }] },
  { group: "status", dim: "status", key: "COMPLETED", res: [/\bCOMPLETED\b/g, new RegExp(String.raw`\bcompleted\s+(?=${COHORT_NOUN_SOURCE}\b)`, "gi")], readings: () => [{ status: ["COMPLETED"] }] },
  { group: "status", dim: "status", key: "ENROLLING_BY_INVITATION", res: [/\benrolling(?:\\?_|\s+)by(?:\\?_|\s+)invitation\b/gi], readings: () => [{ status: ["ENROLLING_BY_INVITATION"] }] },

  { group: "sponsor", dim: "sponsor_class", key: "INDUSTRY", res: [/\bINDUSTRY\b/g, /\bindustry[-\s](?:sponsored|funded|led|sponsors?)\b/gi, new RegExp(String.raw`\bindustry\s+(?=${COHORT_NOUN_SOURCE}\b)`, "gi"), /\bpharma(?:ceutical)?[-\s](?:sponsored|led|sponsors?|compan(?:y|ies))\b/gi], readings: () => [{ sponsor_class: ["INDUSTRY"] }] },
  { group: "sponsor", dim: "sponsor_class", key: "OTHER", res: [/\bOTHER\b/g, /\bacademic(?:ally)?(?:[-\s](?:sponsored|led|sponsors?|centers?|centres?|institutions?))?\b/gi, /\binvestigator[-\s]initiated\b/gi, /\buniversity[-\s](?:sponsored|led)\b/gi], readings: (t) => [{ sponsor_class: ["OTHER"] }, { sponsor_class: nonIndustry(t) }] },
  { group: "sponsor", dim: "sponsor_class", key: "NON_INDUSTRY", res: [/\bnon[-\s]?industry\b/gi], readings: (t) => [{ sponsor_class: nonIndustry(t) }] },

  { group: "design", dim: "allocation", key: "RANDOMIZED", res: [/(?<!non[-\s]?)\brandomi[sz]ed\b/gi], readings: () => [{ allocation: ["RANDOMIZED"] }] },
  { group: "design", dim: "allocation", key: "NON_RANDOMIZED", res: [/\bnon[-\s_]?randomi[sz]ed\b/gi], readings: () => [{ allocation: ["NON_RANDOMIZED"] }, { allocation: ["NON_RANDOMIZED", "NA"] }] },
  { group: "design", dim: "intervention_model", key: "PARALLEL", res: [/\bparallel(?:[-\s](?:group|arm|assignment))?\b/gi], readings: () => [{ intervention_model: ["PARALLEL"] }] },
  { group: "design", dim: "intervention_model", key: "CROSSOVER", res: [/\bcross[-\s]?over\b/gi], readings: () => [{ intervention_model: ["CROSSOVER"] }] },
  { group: "design", dim: "intervention_model", key: "SINGLE_GROUP", res: [/\bsingle[-\s](?:group|arm)\b/gi, token("SINGLE_GROUP")], readings: () => [{ intervention_model: ["SINGLE_GROUP"] }] },
  { group: "design", dim: "intervention_model", key: "FACTORIAL", res: [/\bfactorial\b/gi], readings: () => [{ intervention_model: ["FACTORIAL"] }] },
  { group: "design", dim: "intervention_model", key: "SEQUENTIAL", res: [/\bsequential(?:[-\s]assignment)?\b/gi], readings: () => [{ intervention_model: ["SEQUENTIAL"] }] },
  { group: "design", dim: "masking", key: "NONE", res: [/\bopen[-\s]label\b/gi, /\bun(?:masked|blinded)\b/gi, /\bno\s+masking\b/gi, /\bmasking:?\s+NONE\b/g], readings: () => [{ masking: ["NONE"] }] },
  { group: "design", dim: "masking", key: "SINGLE", res: [/\bsingle[-\s](?:blind(?:ed)?|mask(?:ed|ing)?)\b/gi], readings: () => [{ masking: ["SINGLE"] }] },
  { group: "design", dim: "masking", key: "DOUBLE_BLIND", res: [/\bdouble[-\s]blind(?:ed)?\b/gi], readings: () => [{ masking: ["DOUBLE", "TRIPLE", "QUADRUPLE"] }, { masking: ["DOUBLE"] }] },
  { group: "design", dim: "masking", key: "DOUBLE_MASKED", res: [/\bdouble[-\s]mask(?:ed|ing)?\b/gi], readings: () => [{ masking: ["DOUBLE"] }, { masking: ["DOUBLE", "TRIPLE", "QUADRUPLE"] }] },
  { group: "design", dim: "masking", key: "DOUBLE", res: [/\bDOUBLE\b/g], readings: () => [{ masking: ["DOUBLE"] }] },
  { group: "design", dim: "masking", key: "TRIPLE", res: [/\btriple[-\s](?:blind(?:ed)?|mask(?:ed|ing)?)\b/gi, /\bTRIPLE\b/g], readings: () => [{ masking: ["TRIPLE"] }, { masking: ["TRIPLE", "QUADRUPLE"] }] },
  { group: "design", dim: "masking", key: "QUADRUPLE", res: [/\bquadruple[-\s](?:blind(?:ed)?|mask(?:ed|ing)?)\b/gi, /\bQUADRUPLE\b/g], readings: () => [{ masking: ["QUADRUPLE"] }] },

  { group: "enrollment", dim: "enrollment_type", key: "ACTUAL", res: [/\bACTUAL\b/g, /\bactual\s+enrol?lments?\b/gi], readings: () => [{ enrollment_type: ["ACTUAL"] }] },
  { group: "enrollment", dim: "enrollment_type", key: "ESTIMATED", res: [/\bESTIMATED\b/g, /\b(?:estimated|anticipated)\s+enrol?lments?\b/gi], readings: () => [{ enrollment_type: ["ESTIMATED"] }] },

  { group: "cohort", dim: "cohort", key: "COHORT", res: [/\b(?:eligible|retrieved|selected|registered|cohort)\b/gi], readings: () => [null] }
];

function conceptsFor(table) {
  const endpoint = (table.endpoint_families || []).map((fam) => ({
    group: "endpoint", dim: "endpoint", key: fam.label, res: familyPatterns(fam), readings: () => [{ endpoint: [fam.label] }]
  }));
  return [...STRUCTURE_CONCEPTS, ...endpoint];
}

// Every concept mention on a line; a mention inside a longer one is dropped ("treatment-emergent adverse
// events" is TEAE, not also AE; "INDUSTRY-sponsored" is one mention).
function findMentions(clean, concepts) {
  const all = [];
  for (const c of concepts) {
    for (const re of c.res) {
      for (const m of clean.matchAll(new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`))) {
        if (m[0].length === 0) continue;
        all.push({ start: m.index, end: m.index + m[0].length, concept: c });
      }
    }
  }
  all.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  return all.filter((x, i) => !all.some((y, j) => j !== i && y.start <= x.start && y.end >= x.end && (y.end - y.start) > (x.end - x.start)))
    .filter((x, i, arr) => arr.findIndex((y) => y.start === x.start && y.end === x.end && y.concept.key === x.concept.key) === i);
}

// ── Clauses ──────────────────────────────────────────────────────────────────────────────────────────
function isSentenceEnd(clean, i) {
  if (!/[.!?]/.test(clean[i])) return false;
  const rest = clean.slice(i + 1);
  return /^\s*$/.test(rest) || /^\s+[A-Z*_[(]/.test(rest);
}

// Hard bounds: a table cell ("|"), a ";" or a sentence end. Soft bounds also stop at ", which" or a
// participle after a comma (", making it …", ", confirming …"), where a new clause begins.
function bounds(clean, start, end) {
  let hardStart = 0;
  for (let i = start - 1; i >= 0; i--) {
    if (clean[i] === "|" || clean[i] === ";" || isSentenceEnd(clean, i)) { hardStart = i + 1; break; }
  }
  let hardEnd = clean.length;
  for (let i = end; i < clean.length; i++) {
    if (clean[i] === "|" || clean[i] === ";" || isSentenceEnd(clean, i)) { hardEnd = i; break; }
  }
  const soft = /,\s+(?=(?:which|while|whereas|although|though|but)\b|[a-z]+ing\b)/g;
  let softStart = hardStart;
  let softEnd = hardEnd;
  for (const m of clean.matchAll(soft)) {
    if (m.index < start && m.index >= hardStart) softStart = Math.max(softStart, m.index + 1);
    if (m.index >= end && m.index < softEnd) softEnd = m.index;
  }
  return { hardStart, hardEnd, softStart, softEnd };
}

function isParenthetical(clean, start) {
  for (let i = start - 1; i >= 0; i--) {
    const ch = clean[i];
    if (ch === " " || ch === "*" || ch === "_") continue;
    return ch === "(";
  }
  return false;
}

const STOPPED_TRIALS = /\b(?:stopped|terminated|withdrawn|suspended|graveyard|discontinu\w*|failed|halted)\b/i;
const ENDPOINT_CUE = /\b(?:primary|end[-\s]?points?|outcomes?)\b/i;
const NOT_PRIMARY = /\b(?:secondary|exploratory|tertiary)\b/i;
const QUALIFIER_AFTER = /^[\s-]*(?:only|alone)\b/i;
const QUALIFIER_BEFORE = /\b(?:only|solely|exclusively)[\s-]*$/i;

// ── Judging one statement ────────────────────────────────────────────────────────────────────────────
// Criteria in one fixed field order, so a mark reads the same however the report ordered its words.
const DIM_ORDER = ["phase", "status", "sponsor_class", "allocation", "intervention_model", "masking", "enrollment_type", "endpoint"];
function ordered(criteria) {
  if (!criteria) return criteria;
  const out = {};
  for (const d of DIM_ORDER) if (criteria[d]) out[d] = criteria[d];
  return out;
}
function criteriaKey(criteria) {
  const o = ordered(criteria);
  return o ? JSON.stringify(Object.entries(o).map(([d, v]) => [d, [...v].sort()])) : "null";
}

function distanceOf(mention, st, rightFrom) {
  return mention.end <= st.start ? st.start - mention.end : mention.start - rightFrom;
}

// One group's mentions → its readings, or { ambiguous } when two values of one field are about as near.
function groupReadings(mentions, st, rightFrom, table) {
  const byDim = new Map();
  for (const m of mentions) {
    if (!byDim.has(m.concept.dim)) byDim.set(m.concept.dim, []);
    byDim.get(m.concept.dim).push(m);
  }
  let readings = [{}];
  for (const [, list] of byDim) {
    const byKey = new Map();
    for (const m of list) {
      const d = distanceOf(m, st, rightFrom);
      const prev = byKey.get(m.concept.key);
      if (!prev || d < prev.d) byKey.set(m.concept.key, { d, concept: m.concept });
    }
    const ranked = [...byKey.values()].sort((a, b) => a.d - b.d);
    if (ranked.length > 1 && ranked[1].d - ranked[0].d < VALUE_MARGIN) return { ambiguous: true };
    const options = ranked[0].concept.readings(table);
    const next = [];
    for (const r of readings) for (const o of options) next.push(o === null ? null : { ...r, ...o });
    readings = next;
  }
  return { readings: readings.map(ordered) };
}

function label(criteria) {
  return criteriaLabel(criteria);
}

// The statement in its clause, in whole words: a 90-character window either side that starts or ends
// inside a word moves to the nearest space outside the statement, and "…" says the clause goes on.
function excerptOf(clean, b, st) {
  const keepTo = st.npEnd || st.end;
  let from = Math.max(b.hardStart, st.start - 90);
  let to = Math.min(b.hardEnd, keepTo + 90);
  if (from > b.hardStart && /\S/.test(clean[from - 1] || "")) {
    const space = clean.indexOf(" ", from);
    from = space >= 0 && space < st.start ? space + 1 : st.start;
  }
  if (to < b.hardEnd && /\S/.test(clean[to] || "")) {
    const space = clean.lastIndexOf(" ", to);
    to = space >= keepTo ? space : keepTo;
  }
  const t = clean.slice(from, to).replace(/[\u0000-\u001f\u007f|]/g, " ").replace(/\s+/g, " ").trim()
    .replace(/^(?:[-*+]|\d+[.)]|#{1,6}|>)\s+/, "");
  const body = t.length > 240 ? `${t.slice(0, 239)}…` : t;
  return `${from > b.hardStart ? "…" : ""}${body}${to < b.hardEnd && !body.endsWith("…") ? "…" : ""}`;
}

function statedText(st) {
  return st.form === "percent" ? `${st.pct}%` : st.form === "slash" ? `${st.n}/${st.m}` : `${st.n} of ${st.m}`;
}

function judge(st, criteriaReadings, table) {
  if (st.form === "percent") {
    let first = null;
    for (const criteria of criteriaReadings) {
      const frames = countCriterion(table, criteria);
      if (!first && frames.length) first = { criteria, frame: frames[0] };
      if (frames.some((f) => f.m > 0 && Math.abs((100 * f.n) / f.m - st.pct) <= 1)) {
        const hit = frames.find((f) => f.m > 0 && Math.abs((100 * f.n) / f.m - st.pct) <= 1);
        return { status: "consistent", criteria, frame: hit };
      }
    }
    return first ? { status: "mismatch", criteria: first.criteria, frame: first.frame } : { status: "unmatched", reason: "no_frame" };
  }
  let primary = null;
  for (const criteria of criteriaReadings) {
    const frames = countCriterion(table, criteria).filter((f) => f.m === st.m);
    const hit = frames.find((f) => f.n === st.n);
    if (hit) return { status: "consistent", criteria, frame: hit };
    if (!primary && frames.length) primary = { criteria, frames };
  }
  if (!primary) return { status: "unmatched", reason: "denominator_not_this_count" };
  const distinct = new Set(primary.frames.map((f) => f.n));
  if (distinct.size > 1) return { status: "unmatched", reason: "several_frames" };
  return { status: "mismatch", criteria: primary.criteria, frame: primary.frames[0] };
}

function factIdFor(table, criteria) {
  const want = criteriaKey(criteria);
  const f = (table.facts || []).find((x) => x.criteria && criteriaKey(x.criteria) === want);
  return f ? f.id : null;
}

function evaluate(clean, st, raw, mentions, table, denominators) {
  if (st.form !== "percent") {
    if (st.n > st.m || st.m === 0) return null;
    if (!denominators.has(st.m)) return null; // a denominator the cohort never has: not about the cohort
  }
  const np = st.form === "percent" ? { npEnd: st.npEnd } : cohortPhrase(clean, st.end);
  if (!np) return null;
  const npEnd = np.npEnd || null;
  const record = { ...st, npEnd };
  const b = bounds(clean, st.start, st.end);
  const base = { form: st.form, stated: statedText(st), excerpt: excerptOf(clean, b, record), npEnd, end: st.end };
  const unmatched = (reason) => ({ ...base, status: "unmatched", reason });

  const sentence = clean.slice(b.hardStart, b.hardEnd);
  if (STOPPED_TRIALS.test(sentence)) return unmatched("about_stopped_trials");

  const index = raw.indexOf(st);
  const prevEnd = index > 0 ? (raw[index - 1].npEnd || raw[index - 1].end) : 0;
  const nextStart = index >= 0 && index < raw.length - 1 ? raw[index + 1].start : clean.length;
  const leftFrom = Math.max(b.softStart, prevEnd, st.start - LEFT_CHARS);
  const rightFrom = npEnd || st.end;
  const rightTo = isParenthetical(clean, st.start) ? rightFrom : Math.min(b.softEnd, nextStart, rightFrom + RIGHT_CHARS);
  const eligibleCount = st.form !== "percent" && st.m === table.cohort.eligible_total;

  // Words between the count and its trial noun describe the denominator ("of 64 eligible registered
  // Phase 3 programs"). For the eligible total that is the cohort's own description; for any other
  // count, a field named there narrows the denominator to a subset the statement does not count.
  const inPhrase = mentions.filter((m) => npEnd && m.start >= st.end && m.end <= npEnd);
  if (!eligibleCount && inPhrase.some((m) => m.concept.group !== "cohort")) return unmatched("narrowed_denominator");

  const windowMentions = mentions.filter((m) =>
    (m.end <= st.start && m.start >= leftFrom) || (m.start >= rightFrom && m.end <= rightTo));
  const candidates = [...windowMentions, ...(eligibleCount ? inPhrase.filter((m) => m.concept.group === "cohort") : [])];

  const clause = clean.slice(b.hardStart, b.hardEnd);
  const windowText = clean.slice(leftFrom, rightTo);
  const valid = candidates.filter((m) => {
    if (m.concept.group === "cohort") return eligibleCount;
    if (m.concept.group === "endpoint") return ENDPOINT_CUE.test(clause) && !NOT_PRIMARY.test(windowText);
    return true;
  });
  if (valid.length === 0) return unmatched("no_counted_field_named");

  const groups = new Map();
  for (const m of valid) {
    if (!groups.has(m.concept.group)) groups.set(m.concept.group, []);
    groups.get(m.concept.group).push(m);
  }
  if (groups.has("cohort") && groups.size > 1) return unmatched("several_fields_named");

  const ranked = [...groups.entries()].map(([group, list]) => {
    const resolved = groupReadings(list, st, rightFrom, table);
    const qualified = list.some((m) => QUALIFIER_AFTER.test(clean.slice(m.end, m.end + 10)) || QUALIFIER_BEFORE.test(clean.slice(Math.max(0, m.start - 14), m.start)));
    return { group, distance: Math.min(...list.map((m) => distanceOf(m, st, rightFrom))), ...resolved, qualified };
  });
  // A reading whose counts can never have this denominator is not a reading of this statement.
  const usable = st.form === "percent" ? ranked : ranked.filter((g) => g.ambiguous || g.group === "cohort"
    || (g.readings || []).some((r) => countCriterion(table, r).some((f) => f.m === st.m)));
  if (usable.length === 0) return unmatched("denominator_not_this_count");
  usable.sort((a, b2) => a.distance - b2.distance);
  const best = usable[0];
  if (usable.length > 1 && usable[1].distance - best.distance < CONCEPT_MARGIN) return unmatched("several_fields_named");
  if (best.ambiguous) return unmatched("several_values_named");
  if (best.qualified) return unmatched("qualified_count");

  if (best.group === "cohort") {
    const n = table.cohort.rows;
    const m = table.cohort.eligible_total;
    const fact = { id: "F1", label: label(null), n, m, frame: "eligible" };
    return { ...base, status: st.n === n ? "consistent" : "mismatch", reason: null, fact };
  }
  const verdict = judge(st, best.readings, table);
  if (verdict.status === "unmatched") return unmatched(verdict.reason);
  const fact = {
    id: factIdFor(table, verdict.criteria),
    label: label(verdict.criteria),
    criteria: verdict.criteria,
    n: verdict.frame.n,
    m: verdict.frame.m,
    frame: verdict.frame.frame,
    nct_ids: verdict.frame.nct_ids
  };
  return { ...base, status: verdict.status, reason: null, fact };
}

// The line without the engine's marks, and a map from each kept character to its original index.
function withoutMarks(line) {
  const map = [];
  let clean = "";
  let from = 0;
  for (const m of line.matchAll(ENGINE_MARKS)) {
    for (let i = from; i < m.index; i++) map.push(i);
    clean += line.slice(from, m.index);
    from = m.index + m[0].length;
  }
  for (let i = from; i < line.length; i++) map.push(i);
  clean += line.slice(from);
  return { clean, map };
}

function denominatorsOf(table) {
  const out = new Set([table.cohort.rows, table.cohort.eligible_total]);
  for (const f of table.facts || []) for (const fr of f.frames || []) out.add(fr.m);
  return out;
}

function checkLines(text, table) {
  const lines = String(text || "").split("\n");
  const concepts = conceptsFor(table);
  const denominators = denominatorsOf(table);
  const out = [];
  let fenced = false;
  lines.forEach((line, i) => {
    if (/^\s*(?:```|~~~)/.test(line)) { fenced = !fenced; return; }
    if (fenced) return;
    const { clean, map } = withoutMarks(line);
    const raw = findStatements(clean);
    if (raw.length === 0) return;
    for (const st of raw) {
      const np = st.form === "percent" ? { npEnd: st.npEnd } : cohortPhrase(clean, st.end);
      if (np) st.npEnd = np.npEnd || null;
    }
    const mentions = findMentions(clean, concepts);
    for (const st of raw) {
      const r = evaluate(clean, st, raw, mentions, table, denominators);
      if (r) out.push({ line_index: i, map, ...r });
    }
  });
  return { lines, results: out };
}

/** Every cohort statement in a text, judged: { line, form, stated, excerpt, status, reason, fact }. */
function checkNumeralsInText(text, table) {
  if (!table) return [];
  return checkLines(text, table).results.map(({ line_index, map, npEnd, end, ...r }) => ({ line: line_index + 1, ...r }));
}

function markFor(r) {
  const f = r.fact;
  const pct = r.form === "percent" && f.m > 0 ? ` (${Math.round((100 * f.n) / f.m)}%)` : "";
  const what = String(f.label || "").replace(/[\]\n|]/g, " ");
  return ` ${MARK}: registry records show ${f.n} of ${f.m}${pct} — ${what}]`;
}

/** Mark each mismatched count, after its trial noun ("14 of 20 trials [NUMBER MISMATCH: …]"). Idempotent. */
function annotateNumeralText(text, table) {
  if (!table) return String(text || "");
  const { lines, results } = checkLines(text, table);
  const byLine = new Map();
  for (const r of results) {
    if (r.status !== "mismatch") continue;
    if (!byLine.has(r.line_index)) byLine.set(r.line_index, []);
    byLine.get(r.line_index).push(r);
  }
  for (const [i, list] of byLine) {
    let line = lines[i];
    const points = list.map((r) => {
      const at = r.npEnd || r.end;
      return { pos: at > 0 ? r.map[at - 1] + 1 : 0, mark: markFor(r) };
    }).sort((a, b) => b.pos - a.pos);
    for (const p of points) {
      if (/^\s*\[NUMBER MISMATCH/.test(line.slice(p.pos))) continue;
      line = `${line.slice(0, p.pos)}${p.mark}${line.slice(p.pos)}`;
    }
    lines[i] = line;
  }
  return lines.join("\n");
}

// A section's name in the manifest: the role the orchestrator recorded in its agent id
// ("mission-…:literature_reviewer:2" → "literature_reviewer"), else its task id. Never a filesystem
// path: the manifest ships to the buyer.
function sectionName(st) {
  const role = String(st.agent_id || "").split(":")[1];
  if (role) return role;
  const folder = path.basename(path.dirname(String(st.output_path || "")));
  return String(st.task_id || st.subtask_id || folder || "section");
}

/** The check over each model-written section of a mission (Evidence Desk sections are code, not model). */
function checkSubtaskNumerals(subtaskResults, table, opts = {}) {
  if (!table) return null;
  const readFile = opts.readFile || fs.readFileSync;
  const results = [];
  const unmatched = [];
  let unreadable = 0;
  for (const st of Array.isArray(subtaskResults) ? subtaskResults : []) {
    if (!st || !st.output_path || isDeskAuthoredSubtask(st, readFile)) continue;
    let text;
    try {
      text = readFile(st.output_path, "utf8");
    } catch {
      unreadable += 1;
      continue;
    }
    const section = sectionName(st);
    for (const r of checkNumeralsInText(text, table)) {
      (r.status === "unmatched" ? unmatched : results).push({ section, ...r });
    }
  }
  const counts = {
    statements: results.length + unmatched.length,
    consistent: results.filter((r) => r.status === "consistent").length,
    mismatched: results.filter((r) => r.status === "mismatch").length,
    unmatched: unmatched.length
  };
  return { checked: true, counts, results, unmatched, ...(unreadable > 0 ? { unreadable_sections: unreadable } : {}) };
}

/** Write the marks into each model-written section file. Fail-soft; returns how many marks were written. */
function annotateSubtaskNumerals(subtaskResults, table, opts = {}) {
  if (!table) return 0;
  const readFile = opts.readFile || fs.readFileSync;
  const writeFile = opts.writeFile || fs.writeFileSync;
  let marked = 0;
  for (const st of Array.isArray(subtaskResults) ? subtaskResults : []) {
    if (!st || !st.output_path || isDeskAuthoredSubtask(st, readFile)) continue;
    try {
      const before = readFile(st.output_path, "utf8");
      const after = annotateNumeralText(before, table);
      if (after !== before) {
        writeFile(st.output_path, after);
        marked += after.split(MARK).length - before.split(MARK).length;
      }
    } catch { /* fail-soft: the manifest still carries the flag and the list */ }
  }
  return marked;
}

module.exports = {
  checkNumeralsInText,
  checkSubtaskNumerals,
  annotateNumeralText,
  annotateSubtaskNumerals,
  NUMBER_MARK: MARK
};
