"use strict";

// fact-compiler.js — the counts a Trial Design Benchmark report states about its cohort, computed by code
// from the very ClinicalTrials.gov records design-benchmark.md is rendered from.
//
// Found 2026-11-04 (run #7, workflow-e5947dccdce0e06fde1884b5, ALS): the sealed report says twice that
// "14 of 20 trials" use ALSFRS-R as a primary endpoint; its own design-benchmark.csv, built from the same
// 20 records, shows 9. Every identifier in that report passed the citation gate, re-resolution and the
// retraction screen, because nothing checked a number the model typed. Phase 1 of the engine blueprint
// (product-strategy/engine-blueprint-2026-12.md, "Computed numbers", 2026-12-08) computes those counts
// once and uses them twice: rendered into the prompts (tool-prefetch.js: ahead of the records in the
// cohort role's, and since Phase 1b in every later section's of the same run, as a document of its own)
// and compared with the shipped text after the citation gate (numeral-check.js).
//
// Pure functions of the records: the same records give the same table, with no model call and no clock.
//   - A count is "n of m" with its denominator stated: every row, executed trials only (the frame the
//     benchmark's summary statistics use, design-benchmark.js NON_EXECUTED_STATUSES), or the rows that
//     report the field. A frame is kept only when its rows differ from a frame already listed.
//   - An endpoint family is matched in the registered primary-outcome text by acronym (case as written,
//     token-bounded, an optional plural "s") or by spelled-out name (any case, any separators). Names
//     come from a short built-in list and from the records' own definitions ("Expansion (ACR)",
//     "(ACR, Expansion)"). The indication's own name never becomes a family ("ALS" describes every trial
//     of an ALS cohort), and a learned acronym needs a spelled-out long form beside it.
//   - Single-word names are never families: run #7's NCT07322003 measures ALSFRS-R "adjusted for
//     mortality", which names no mortality endpoint.

const { NON_EXECUTED_STATUSES } = require("../monetization/design-benchmark.js");

const SCHEMA = "fact-table-v1";

// The registry fields a cohort statement can count, in the order the tables print them.
const DIMENSIONS = Object.freeze([
  { key: "phase", label: "Phase" },
  { key: "status", label: "Status" },
  { key: "sponsor_class", label: "Lead sponsor class" },
  { key: "allocation", label: "Allocation" },
  { key: "intervention_model", label: "Intervention model" },
  { key: "masking", label: "Masking" },
  { key: "enrollment_type", label: "Enrollment type" }
]);
const DESIGN_KEYS = Object.freeze(["allocation", "intervention_model", "masking"]);
const DIM_WORDS = Object.freeze({
  phase: "phase",
  status: "status",
  sponsor_class: "lead sponsor class",
  allocation: "allocation",
  intervention_model: "intervention model",
  masking: "masking",
  enrollment_type: "enrollment type"
});

// Endpoints common enough in Phase 3 programs to name without a definition in the record. Acronyms are
// matched with the case written here; a hyphen or space between an acronym's parts is optional.
const BUILT_IN_FAMILIES = Object.freeze([
  { label: "ALSFRS-R", acronyms: ["ALSFRS-R"], names: ["ALS Functional Rating Scale Revised", "Revised ALS Functional Rating Scale", "Amyotrophic Lateral Sclerosis Functional Rating Scale Revised", "Revised Amyotrophic Lateral Sclerosis Functional Rating Scale"] },
  { label: "OS", acronyms: ["OS"], names: ["overall survival"] },
  { label: "PFS", acronyms: ["PFS"], names: ["progression free survival"] },
  { label: "DFS", acronyms: ["DFS"], names: ["disease free survival"] },
  { label: "EFS", acronyms: ["EFS"], names: ["event free survival"] },
  { label: "ORR", acronyms: ["ORR"], names: ["objective response rate", "overall response rate"] },
  { label: "DoR", acronyms: ["DoR", "DOR"], names: ["duration of response"] },
  { label: "HbA1c", acronyms: ["HbA1c", "HbA1C", "HBA1C", "A1C", "A1c"], names: ["glycated hemoglobin", "glycated haemoglobin", "glycosylated hemoglobin", "glycosylated haemoglobin", "hemoglobin A1c", "haemoglobin A1c"] },
  { label: "FVC", acronyms: ["FVC"], names: ["forced vital capacity"] },
  { label: "SVC", acronyms: ["SVC"], names: ["slow vital capacity"] },
  { label: "FEV1", acronyms: ["FEV1"], names: ["forced expiratory volume in 1 second", "forced expiratory volume in one second"] },
  { label: "EDSS", acronyms: ["EDSS"], names: ["expanded disability status scale"] },
  { label: "MMSE", acronyms: ["MMSE"], names: ["mini mental state examination", "mini mental state exam"] },
  { label: "CDR-SB", acronyms: ["CDR-SB"], names: ["clinical dementia rating sum of boxes"] },
  { label: "ADAS-Cog", acronyms: ["ADAS-Cog", "ADAS-cog", "ADAS-COG"], names: ["Alzheimer's disease assessment scale cognitive", "Alzheimer disease assessment scale cognitive", "Alzheimers disease assessment scale cognitive"] },
  { label: "6MWD", acronyms: ["6MWD", "6MWT"], names: ["six minute walk distance", "six minute walk test", "6 minute walk distance", "6 minute walk test"] },
  { label: "NfL", acronyms: ["NfL", "NF-L"], names: ["neurofilament light"] },
  { label: "TEAE", acronyms: ["TEAE"], names: ["treatment emergent adverse event"] },
  { label: "SAE", acronyms: ["SAE"], names: ["serious adverse event"] },
  { label: "AE", acronyms: ["AE"], names: ["adverse event"] },
  { label: "CAFS", acronyms: ["CAFS"], names: ["combined assessment of function and survival", "combined assessment of functional and survival"] }
]);

// Defined in outcome text but never an endpoint: analysis populations, routes, dosing schedules, who
// reviews a response and by which criteria (found in the NSCLC benchmark runs: "PFS by BICR per
// RECIST 1.1"), and the bodies that name a scale (an AUD run: "World Health Organization (WHO) risk
// drinking level"). Keys are acronymKey's: upper case, letters and digits only.
const NOT_ENDPOINT_ACRONYMS = new Set([
  "ITT", "MITT", "PP", "FAS", "IV", "SC", "PO", "IM", "BID", "TID", "QD", "QID", "QW", "Q2W", "Q3W", "Q4W", "PK",
  "BICR", "BIRC", "ICR", "IRC", "IRF", "RECIST", "IRECIST", "MRECIST", "RANO", "CTCAE", "MEDDRA",
  "WHO", "NCI", "FDA", "EMA", "NIH"
]);

function text(v) {
  return typeof v === "string" ? v.trim() : "";
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function acronymKey(acronym) {
  return String(acronym || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

function nameWords(name) {
  return String(name || "").split(/[^A-Za-z0-9]+/).filter(Boolean);
}

// "adverse events" and "Adverse Event" are one name: lower case, and the last word's plural "s" dropped.
function nameKey(name) {
  const words = nameWords(name).map((w) => w.toLowerCase());
  if (words.length > 0 && words[words.length - 1].length > 3) words[words.length - 1] = words[words.length - 1].replace(/s$/, "");
  return words.join(" ");
}

// The regular expressions that find a family in any text, rebuilt from its plain spec so a table read
// back from fact-table.json works the same as a fresh one.
function familyPatterns(family) {
  const out = [];
  for (const acronym of Array.isArray(family && family.acronyms) ? family.acronyms : []) {
    const parts = String(acronym).split(/[\s-]+/).filter(Boolean).map(escapeRegExp);
    if (parts.length === 0) continue;
    out.push(new RegExp(String.raw`(?<![A-Za-z0-9])${parts.join(String.raw`[\s-]?`)}s?(?![A-Za-z0-9])`, "g"));
  }
  for (const name of Array.isArray(family && family.names) ? family.names : []) {
    const words = nameWords(name);
    if (words.length < 2) continue;
    const last = words[words.length - 1];
    const stem = last.length > 3 ? last.replace(/s$/i, "") : last;
    const body = [...words.slice(0, -1), stem].map(escapeRegExp).join(String.raw`[^A-Za-z0-9\n]{1,4}`);
    out.push(new RegExp(String.raw`(?<![A-Za-z0-9])${body}s?(?![A-Za-z0-9])`, "gi"));
  }
  return out;
}

// Schwartz & Hearst (2003): the shortest run of words ending at the candidate's end that holds the
// acronym's letters in order, its first letter at a word start. Null when there is no such run, which
// is the usual answer for a reordered name ("Revised ALS Functional Rating Scale (ALSFRS-R)").
function longFormFor(acronym, candidateText, { whole = false } = {}) {
  const letters = acronymKey(acronym).toLowerCase();
  if (letters.length < 2) return null;
  const words = String(candidateText || "").trim().split(/\s+/).filter(Boolean);
  const maxWords = Math.min(letters.length + 5, letters.length * 2);
  const candidate = (whole ? words : words.slice(-maxWords)).join(" ");
  if (!candidate) return null;
  const lf = candidate.toLowerCase();
  let s = letters.length - 1;
  let l = lf.length - 1;
  while (s >= 0) {
    const ch = letters[s];
    while ((l >= 0 && lf[l] !== ch) || (s === 0 && l > 0 && /[a-z0-9]/.test(lf[l - 1]))) l--;
    if (l < 0) return null;
    l--;
    s--;
  }
  const start = lf.lastIndexOf(" ", l) + 1;
  const longForm = candidate.slice(start).replace(/[\s,;:.\-–]+$/, "").trim();
  if (nameWords(longForm).length < 2 || longForm.length <= acronym.length) return null;
  // A bracket or a quotation mark inside means the window ran past the name into what it qualifies (an
  // AUD record: ketone ester "(R)-3-hydroxybutyl (R)-3-hydroxybutyrate" (KE)).
  if (/["“”()[\]{}]/.test(longForm)) return null;
  return longForm;
}

// An acronym token: 2 to 12 characters of letters, digits and inner hyphens, at least two capitals.
const ACRONYM_TOKEN = /^(?=(?:[^A-Z]*[A-Z]){2})[A-Za-z0-9](?:[A-Za-z0-9-]{0,10}[A-Za-z0-9])?$/;
const PAREN = /\(([^()]{1,160})\)/g;

// Definitions the records spell out: "Treatment Emergency Adverse Events (TEAEs)" and
// "(CAFS, Combined Assessment of Functional and Survival)". A plural acronym is singular here ("TEAEs").
function learnDefinitions(measures) {
  const out = [];
  for (const measure of measures) {
    const s = String(measure || "");
    for (const m of s.matchAll(PAREN)) {
      const parts = m[1].trim().split(/\s*[,;]\s*/);
      const head = parts[0];
      if (!ACRONYM_TOKEN.test(head)) continue;
      const acronym = /[A-Z]s$/.test(head) ? head.slice(0, -1) : head;
      if (NOT_ENDPOINT_ACRONYMS.has(acronymKey(acronym))) continue;
      const name = parts.length > 1
        ? longFormFor(acronym, parts.slice(1).join(", "), { whole: true })
        : longFormFor(acronym, s.slice(0, m.index));
      if (name) out.push({ acronym, name });
    }
  }
  return out;
}

// What the indication itself is called: its initials ("amyotrophic lateral sclerosis" → ALS) and each
// word of two or more characters ("ALS" given as the indication).
function indicationKeys(indication) {
  const words = String(indication || "").split(/[^A-Za-z0-9]+/).filter(Boolean);
  const keys = new Set();
  if (words.length > 1) keys.add(words.map((w) => w[0]).join("").toUpperCase());
  for (const w of words) if (w.length >= 2) keys.add(w.toUpperCase());
  return keys;
}

function buildFamilies(measures, indication) {
  const byKey = new Map();
  for (const f of BUILT_IN_FAMILIES) {
    byKey.set(acronymKey(f.label), { label: f.label, display: f.names[0], acronyms: [...f.acronyms], names: [...f.names] });
  }
  for (const { acronym, name } of learnDefinitions(measures)) {
    const key = acronymKey(acronym);
    let fam = byKey.get(key);
    if (!fam) {
      fam = { label: acronym, display: name, acronyms: [acronym], names: [] };
      byKey.set(key, fam);
    }
    if (!fam.names.some((n) => nameKey(n) === nameKey(name))) fam.names.push(name);
  }
  const excluded = indicationKeys(indication);
  const indicationName = nameKey(indication);
  return [...byKey.values()].filter((fam) =>
    !excluded.has(acronymKey(fam.label)) && !fam.names.some((n) => indicationName && nameKey(n) === indicationName));
}

function normalizeRow(record) {
  const measures = (Array.isArray(record.primaryOutcomes) ? record.primaryOutcomes : [])
    .map((o) => (o && typeof o === "object" ? text(o.measure) : text(o)))
    .filter(Boolean);
  const status = text(record.status).toUpperCase();
  return {
    nct_id: text(record.nctId),
    phase: text(record.phase).toUpperCase(),
    status,
    sponsor_class: text(record.sponsorClass).toUpperCase(),
    allocation: text(record.allocation).toUpperCase(),
    intervention_model: text(record.interventionModel).toUpperCase(),
    masking: text(record.masking).toUpperCase(),
    enrollment_type: text(record.enrollmentType).toUpperCase(),
    executed: !NON_EXECUTED_STATUSES.has(status),
    measures,
    endpoints: []
  };
}

function rowMatches(row, criteria) {
  return Object.keys(criteria).every((dim) => {
    const want = Array.isArray(criteria[dim]) ? criteria[dim] : [];
    if (dim === "endpoint") return want.some((f) => row.endpoints.includes(f));
    return want.includes(row[dim]);
  });
}

function rowReports(row, criteria) {
  return Object.keys(criteria).every((dim) => (dim === "endpoint" ? row.measures.length > 0 : Boolean(row[dim])));
}

// Every denominator a count over `criteria` can honestly have, each with its numerator and trials.
function framesFor(rows, criteria) {
  const frames = [];
  const seen = new Set();
  const add = (frame, set) => {
    if (set.length === 0) return;
    const key = set.map((r) => r.nct_id).join(",");
    if (seen.has(key)) return;
    seen.add(key);
    const hits = set.filter((r) => rowMatches(r, criteria));
    frames.push({ frame, n: hits.length, m: set.length, nct_ids: hits.map((r) => r.nct_id) });
  };
  add("all", rows);
  const executed = rows.filter((r) => r.executed);
  add("executed", executed);
  add("reporting", rows.filter((r) => rowReports(r, criteria)));
  add("executed_reporting", executed.filter((r) => rowReports(r, criteria)));
  return frames;
}

/** The frames of any criterion (a fact or a combination no fact lists), from a compiled table. */
function countCriterion(table, criteria) {
  if (!table || !Array.isArray(table.rows) || !criteria || typeof criteria !== "object") return [];
  return framesFor(table.rows, criteria);
}

function tallyValues(values) {
  const counts = new Map();
  for (const v of values) if (v) counts.set(v, (counts.get(v) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** A criterion in words: "allocation RANDOMIZED, masking QUADRUPLE", "primary outcome names ALSFRS-R". */
function criteriaLabel(criteria) {
  if (!criteria || typeof criteria !== "object") return "programs retrieved, of those eligible";
  return Object.keys(criteria).map((dim) => {
    const values = (Array.isArray(criteria[dim]) ? criteria[dim] : []).join(" or ");
    return dim === "endpoint" ? `primary outcome names ${values}` : `${DIM_WORDS[dim] || dim} ${values}`;
  }).join(", ");
}

/**
 * The fact table for a design-benchmark cohort, or null when there is no record to count.
 * opts: { indication, eligibleTotal, selectionRule, sort } (each falls back to the cohort array's own
 * non-enumerable properties, as ctgov-design-benchmark.js sets them).
 */
function compileCohortFacts(records, opts = {}) {
  const list = Array.isArray(records)
    ? records.filter((r) => r && typeof r === "object" && text(r.nctId))
    : [];
  if (list.length === 0) return null;
  const rows = list.map(normalizeRow);
  const eligibleRaw = Number(opts.eligibleTotal !== undefined && opts.eligibleTotal !== null ? opts.eligibleTotal : records.eligibleTotal);
  const eligibleTotal = Number.isFinite(eligibleRaw) && eligibleRaw >= rows.length ? eligibleRaw : rows.length;
  const indication = text(opts.indication);

  const families = buildFamilies(rows.flatMap((r) => r.measures), indication);
  const endpointFamilies = [];
  for (const fam of families) {
    const patterns = familyPatterns(fam);
    const terms = [];
    const members = [];
    for (const row of rows) {
      let hit = false;
      for (const measure of row.measures) {
        for (const re of patterns) {
          re.lastIndex = 0;
          for (const m of measure.matchAll(re)) {
            hit = true;
            if (terms.length < 8 && !terms.includes(m[0])) terms.push(m[0]);
          }
        }
      }
      if (hit) {
        members.push(row.nct_id);
        row.endpoints.push(fam.label);
      }
    }
    if (members.length > 0) {
      endpointFamilies.push({ label: fam.label, display: fam.display, acronyms: fam.acronyms, names: fam.names, matched_terms: terms, members });
    }
  }
  endpointFamilies.sort((a, b) => b.members.length - a.members.length || a.label.localeCompare(b.label));

  const facts = [{
    id: "F1",
    dimension: "cohort",
    value: "retrieved_of_eligible",
    label: "Programs retrieved, of those eligible",
    criteria: null,
    frames: [{ frame: "eligible", n: rows.length, m: eligibleTotal, nct_ids: rows.map((r) => r.nct_id) }]
  }];
  const push = (dimension, value, criteria) => {
    facts.push({ id: `F${facts.length + 1}`, dimension, value, label: criteriaLabel(criteria), criteria, frames: framesFor(rows, criteria) });
  };
  for (const dim of DIMENSIONS) {
    if (dim.key === "enrollment_type") {
      // The three design fields together, just before enrollment: the combination a report most often
      // names in one breath ("randomized, parallel, quadruple-masked").
      const designRows = rows.filter((r) => DESIGN_KEYS.every((k) => r[k]));
      for (const [triple] of tallyValues(designRows.map((r) => DESIGN_KEYS.map((k) => r[k]).join(" / ")))) {
        const [allocation, intervention_model, masking] = triple.split(" / ");
        push("design", triple, { allocation: [allocation], intervention_model: [intervention_model], masking: [masking] });
      }
    }
    for (const [value] of tallyValues(rows.map((r) => r[dim.key]))) push(dim.key, value, { [dim.key]: [value] });
  }
  for (const fam of endpointFamilies) push("endpoint", fam.label, { endpoint: [fam.label] });

  return {
    schema: SCHEMA,
    indication: indication || null,
    cohort: {
      rows: rows.length,
      eligible_total: eligibleTotal,
      executed_rows: rows.filter((r) => r.executed).length,
      selection_rule: text(opts.selectionRule || records.selectionRule) || null,
      sort: text(opts.sort || records.sort) || null
    },
    rows,
    endpoint_families: endpointFamilies,
    facts
  };
}

function frameOf(fact, name) {
  return (Array.isArray(fact.frames) ? fact.frames : []).find((f) => f.frame === name) || null;
}

function countText(fact) {
  const all = frameOf(fact, "all") || frameOf(fact, "eligible");
  if (!all) return "";
  const executed = frameOf(fact, "executed");
  return `${all.n} of ${all.m}${executed ? ` (${executed.n} of ${executed.m} executed)` : ""}`;
}

// Third-party registry text printed in markdown: plain words only (no brackets, pipes, angle brackets
// or control characters), so it can never open a link or split a table cell.
function plain(s, max = 200) {
  const t = String(s || "").replace(/[\u0000-\u001f\u007f[\]|<>]/g, " ").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

function familyTitle(fam) {
  return fam.display && nameKey(fam.display) !== nameKey(fam.label) ? `${fam.label} (${plain(fam.display, 80)})` : fam.label;
}

/**
 * The facts as a compact block for a prompt (positive wording only). By default the block opens the
 * cohort's own live-data document, ahead of the records it counts. opts.shared (Phase 1b, 2026-12-08):
 * the same counts for a later section of the run, whose prompt carries no records, so the opening
 * line names where they came from instead of pointing at records below. Only that line differs.
 */
function renderFactsForPrompt(table, opts = {}) {
  if (!table || !Array.isArray(table.facts) || table.facts.length === 0) return "";
  const lines = [
    opts && opts.shared === true
      ? "_Computed counts for this run's design-benchmark cohort, counted by code from the same " +
        "ClinicalTrials.gov records an earlier section of this run received. When your section states " +
        "how many of these trials share a phase, status, sponsor class, design feature or primary endpoint, " +
        "use these counts and their denominators, written exactly as given here, in place of a count of " +
        "these trials taken from an earlier section:_"
      : "_Computed counts for the cohort below (counted by code from these same records). When the report " +
        "states how many of these trials share a phase, status, sponsor class, design feature or primary " +
        "endpoint, use these counts and their denominators, and write each count you use in your section " +
        "exactly as given here, so the sections written after yours can reuse it:_"
  ];
  const cohort = table.facts.find((f) => f.dimension === "cohort");
  if (cohort) lines.push(`- Cohort: ${countText(cohort)} eligible registered programs.`);
  const byDim = new Map();
  for (const f of table.facts) {
    if (f.dimension === "cohort" || f.dimension === "endpoint") continue;
    if (!byDim.has(f.dimension)) byDim.set(f.dimension, []);
    byDim.get(f.dimension).push(f);
  }
  const dimTitle = (key) => (key === "design" ? "Allocation / model / masking together" : (DIMENSIONS.find((d) => d.key === key) || { label: key }).label);
  for (const [key, facts] of byDim) {
    lines.push(`- ${dimTitle(key)}: ${facts.map((f) => `${f.value} ${countText(f)}`).join("; ")}.`);
  }
  for (const f of table.facts.filter((x) => x.dimension === "endpoint")) {
    const fam = (table.endpoint_families || []).find((e) => e.label === f.value) || { label: f.value };
    const all = frameOf(f, "all");
    lines.push(`- Primary outcome names ${familyTitle(fam)}: ${countText(f)}${all && all.nct_ids.length ? `: ${all.nct_ids.join(", ")}` : ""}.`);
  }
  lines.push(
    "_An endpoint count covers the trials whose registered primary-outcome text names that endpoint, by " +
    "acronym or by its spelled-out name; a trial whose outcome text uses other words (for example " +
    "\"disease progression\") is counted under none of them._"
  );
  return `${lines.join("\n")}\n\n`;
}

/**
 * fact-table.md: every computed count, its denominator and the trials behind it. opts.numberCheck: the
 * engine compared the report's counts with these (it does when the cohort reached a section's prompt);
 * without it the file says nothing about a comparison.
 */
function renderFactTableMarkdown(table, opts = {}) {
  if (!table || !Array.isArray(table.facts)) return "";
  const c = table.cohort || {};
  const lines = [
    "# Fact Table: Counts Computed From the Registry Records",
    "",
    `**Cohort: ${c.rows} of ${c.eligible_total} eligible registered program(s)**` +
      `${table.indication ? ` for **${plain(table.indication, 120)}**` : ""}, the same ClinicalTrials.gov records as ` +
      "`design-benchmark.md` and `design-benchmark.csv`.",
    ""
  ];
  if (c.selection_rule) lines.push(`**Selection rule.** ${plain(c.selection_rule, 400)}${c.sort ? ` (sort: \`${plain(c.sort, 80)}\`)` : ""}`, "");
  lines.push(
    "Every count below was computed by code from those records; no language model wrote a number here." +
      (opts.numberCheck === true
        ? " The engine compares the counts the narrative report states about this cohort with these: any that " +
          "disagree are marked [NUMBER MISMATCH] in the report, and the result is under \"Number check\" in " +
          "`reproducibility-manifest.md`."
        : ""),
    "",
    `A count reads "n of m": n trials match, of m in the frame. The frame is every retrieved trial unless the row says otherwise; ` +
    `"executed" counts only trials whose status shows the protocol was carried out (the frame the benchmark's summary uses), ` +
    "and a count over the trials that report a field is listed when some trial leaves it blank.",
    "",
    "| Fact | Counted | Count | Trials |",
    "|---|---|---|---|"
  );
  for (const f of table.facts) {
    const extra = (f.frames || []).filter((fr) => fr.frame === "reporting" || fr.frame === "executed_reporting")
      .map((fr) => `${fr.n} of ${fr.m} ${fr.frame === "reporting" ? "reporting the field" : "executed and reporting the field"}`);
    const count = `${countText(f)}${extra.length ? `; ${extra.join("; ")}` : ""}`;
    const all = frameOf(f, "all");
    const trials = f.dimension === "cohort" ? "every row of the benchmark" : (all && all.nct_ids.length ? all.nct_ids.join(", ") : "none");
    lines.push(`| ${f.id} | ${plain(f.label, 160)} | ${count} | ${trials} |`);
  }
  lines.push("", "## How an endpoint is counted", "");
  if (!Array.isArray(table.endpoint_families) || table.endpoint_families.length === 0) {
    lines.push("No primary outcome in this cohort names an endpoint by an acronym or name the engine recognizes, so no endpoint is counted.", "");
  } else {
    lines.push("A trial counts toward an endpoint when its registered primary-outcome text names it, by acronym or by its spelled-out name. The wording matched in this cohort:", "");
    for (const fam of table.endpoint_families) {
      const terms = (fam.matched_terms || []).map((t) => `"${plain(t, 80)}"`).join(", ");
      lines.push(`- **${plain(familyTitle(fam), 120)}**: ${fam.members.length} trial(s), matched as ${terms || "the acronym"}.`);
    }
    lines.push("");
  }
  const unnamed = (table.rows || []).filter((r) => r.endpoints.length === 0);
  if (unnamed.length > 0) {
    lines.push("Trials whose primary outcome names none of the endpoints above (their outcome text, shortened):", "");
    for (const r of unnamed) {
      lines.push(`- ${r.nct_id}: ${r.measures.length ? r.measures.map((m) => `"${plain(m, 100)}"`).join("; ") : "no primary outcome returned"}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

// RFC 4180 reading of the CSV design-benchmark.js writes (every cell quoted, quotes doubled).
function parseCsv(csvText) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const s = String(csvText || "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === "\"") {
        if (s[i + 1] === "\"") { cell += "\""; i++; } else quoted = false;
      } else cell += ch;
    } else if (ch === "\"") quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => v !== ""));
}

/**
 * Records rebuilt from a sealed bundle's design-benchmark.csv, so an older run's report can be checked
 * against its own cohort. The CSV joins a trial's primary outcomes with " | ", so a measure that itself
 * contains " | " comes back as two. It does not carry the eligible total: pass it as opts.eligibleTotal.
 */
function recordsFromBenchmarkCsv(csvText) {
  const [header, ...body] = parseCsv(csvText);
  if (!header) return [];
  const col = (name) => header.indexOf(name);
  const get = (r, name) => (col(name) >= 0 ? String(r[col(name)] || "") : "");
  return body.map((r) => ({
    nctId: get(r, "nct_id"),
    phase: get(r, "phase"),
    status: get(r, "status"),
    sponsor: get(r, "sponsor"),
    sponsorClass: get(r, "sponsor_class"),
    allocation: get(r, "allocation"),
    interventionModel: get(r, "intervention_model"),
    masking: get(r, "masking"),
    enrollmentType: get(r, "enrollment_type"),
    primaryOutcomes: get(r, "primary_outcome_measures").split(" | ").map((m) => m.trim()).filter(Boolean).map((measure) => ({ measure }))
  })).filter((rec) => rec.nctId);
}

module.exports = {
  compileCohortFacts,
  countCriterion,
  criteriaLabel,
  familyPatterns,
  renderFactsForPrompt,
  renderFactTableMarkdown,
  recordsFromBenchmarkCsv,
  FACT_TABLE_SCHEMA: SCHEMA
};
