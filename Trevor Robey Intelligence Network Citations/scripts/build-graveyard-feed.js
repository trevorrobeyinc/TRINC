"use strict";

// build-graveyard-feed.js — build the Trial Graveyard Feed (v1.1) for one therapeutic area from live
// ClinicalTrials.gov data: the full register (the paid files) and a free evaluation sample. The
// render is deterministic (trinc-bridge/mcp/ctgov-supplemental/trial-graveyard-feed.js); the source is
// public; no PHI.
//
// Usage:
//   node scripts/build-graveyard-feed.js --condition "glioblastoma" [--out <dir>] [--asOf YYYY-MM-DD] [--teaserRows 5]
//
// Output layout (<out>/):
//   paid/register.csv, paid/citation-index.csv, paid/data-dictionary.md
//   free/register-sample.csv, free/citation-index-sample.csv, free/data-dictionary.md, free/SAMPLE-NOTICE.md
//   summary.json
//
// v1.1 (2026-12-16): one census call per area that also carries the registry fields the feed ships
// (feedFields), up to the fetcher's hard ceiling of 5,000 records (the old 2,000-record default cut
// breast cancer, 2,034 stopped trials, short of a census); no protocol change-history requests (the
// endpoint answered HTTP 403 from 2026-10-08, and the five columns it fed are gone); rows in NCT-number
// order, so the free sample is the same first rows on every build; and a coded stop reason per row.

const fs = require("node:fs");
const path = require("node:path");
const {
  createCtgovSupplemental,
  CENSUS_HARD_CEILING,
} = require("../trinc-bridge/mcp/ctgov-supplemental/ctgov-supplemental.js");
const {
  buildTrialGraveyardFeed,
  ENTITY_DISCLOSURE,
  FEED_VERSION,
  FEED_FILES,
  LIST_SEPARATOR,
  REGISTER_COLUMNS,
  SPONSOR_CLASSES,
  DATE_TYPES,
} = require("../trinc-bridge/mcp/ctgov-supplemental/trial-graveyard-feed.js");
const {
  CATEGORY_IDS,
  NOT_STATED,
  UNCLASSIFIED,
  STOP_REASON_RULES_VERSION,
} = require("../trinc-bridge/mcp/ctgov-supplemental/stop-reason-category.js");
const { assertNoBannedContent } = require("../trinc-bridge/distribution/license-allowlist.js");

const CHEMBL_ID = /\bCHEMBL\d+\b/i;
const STOP_REASON_CODES = new Set([...CATEGORY_IDS, NOT_STATED, UNCLASSIFIED]);
// The listing copy states no price and promises no refresh schedule (both are the operator's to set).
const PRICE = /\$\s?\d|\bUSD\b/;
const SCHEDULE = /\b(?:daily|weekly|monthly|quarterly|annually|every\s+(?:day|week|month|quarter|year))\b/i;
// The hand-written files that go to buyers with the feed (README.md and NOTICE.md sit at the top of the
// bucket's current/ prefix) or onto the listing (product-description.md).
const LISTING_COPY = ["README.md", "NOTICE.md", "product-description.md"];

// The shipment gate's own DrugBank check, plus no ChEMBL id: what every shipped file must pass.
function checkShippedText(label, text, problems) {
  try {
    assertNoBannedContent(text);
  } catch (err) {
    problems.push(`${label}: ${err.message}`);
  }
  if (CHEMBL_ID.test(text)) problems.push(`${label}: ChEMBL id found`);
}

// One register line as RFC 4180 fields (the renderer never writes a line break inside a value).
function parseCsvLine(line) {
  const fields = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ",") {
      fields.push(field);
      field = "";
    } else {
      field += c;
    }
  }
  fields.push(field);
  return fields;
}

// What the dictionary promises about each register row, checked on the file itself: the documented
// width, lists whose items hold no "|" and no repeat, and stop-reason codes that the rules can produce,
// led by stop_reason_category, from the rules version the build ran.
function checkRegisterRows(lines, problems) {
  const header = lines[0];
  if (header !== REGISTER_COLUMNS.join(",")) {
    problems.push("register.csv's header is not the documented schema");
    return;
  }
  const at = Object.fromEntries(REGISTER_COLUMNS.map((name, index) => [name, index]));
  const bad = { width: 0, pipe: 0, repeat: 0, codes: 0 };
  for (const line of lines.slice(1)) {
    const fields = parseCsvLine(line);
    if (fields.length !== REGISTER_COLUMNS.length) {
      bad.width += 1;
      continue;
    }
    for (const column of ["conditions", "interventions"]) {
      if (!fields[at[column]]) continue;
      const items = fields[at[column]].split(LIST_SEPARATOR);
      if (items.some((item) => !item || item.includes("|"))) bad.pipe += 1;
      if (new Set(items.map((item) => item.toLowerCase())).size !== items.length) bad.repeat += 1;
    }
    const codes = fields[at.stop_reason_categories].split(LIST_SEPARATOR);
    if (codes[0] !== fields[at.stop_reason_category] || !codes.every((id) => STOP_REASON_CODES.has(id)) ||
        fields[at.stop_reason_rules_version] !== STOP_REASON_RULES_VERSION) {
      bad.codes += 1;
    }
  }
  if (bad.width) problems.push(`${bad.width} register row(s) do not have ${REGISTER_COLUMNS.length} fields`);
  if (bad.pipe) problems.push(`${bad.pipe} list value(s) hold an empty item or a "|" inside an item`);
  if (bad.repeat) problems.push(`${bad.repeat} list value(s) repeat an item`);
  if (bad.codes) problems.push(`${bad.codes} row(s) have stop-reason codes the rules cannot produce`);
}

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

function slug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

// The shipped product lives in workspace/aws-marketplace-listing/trial-graveyard-feed/data/, and
// fs.writeFileSync overwrites without asking. A build goes to a staging folder; promoting one into
// data/ is a reviewed copy, never a build. True when the path is inside any "trial-graveyard-feed/data".
function isShippedDataPath(dir) {
  const parts = path.resolve(dir).split(path.sep);
  return parts.some((part, i) => part === "trial-graveyard-feed" && parts[i + 1] === "data");
}

async function main() {
  const condition = arg("condition", "");
  if (!condition) {
    console.error('Missing --condition. Example: node scripts/build-graveyard-feed.js --condition "glioblastoma"');
    process.exit(1);
  }
  const asOf = arg("asOf", new Date().toISOString().slice(0, 10));
  const teaserRows = Math.min(Math.max(parseInt(arg("teaserRows", "5"), 10) || 5, 1), 50);
  const outDir = arg("out", path.join("workspace", "distribution", "graveyard-feed", `${slug(condition)}-${asOf}`));
  if (isShippedDataPath(outDir)) {
    console.error(`[graveyard-feed] REFUSED: --out ${outDir} is inside the shipped trial-graveyard-feed/data/ folder.`);
    console.error("[graveyard-feed] Build into a staging folder (scripts/refresh-graveyard-feeds.sh uses refresh-<date>/) and copy after review.");
    process.exit(1);
  }
  for (const retired of ["pageSize", "historySample"]) {
    if (arg(retired, null)) console.log(`[graveyard-feed] NOTE: --${retired} is ignored in v${FEED_VERSION}.`);
  }

  // ClinicalTrials.gov asks no contact of an API client. The build names one in its User-Agent only
  // when the operator sets TRINC_CTGOV_CONTACT_EMAIL; otherwise the User-Agent is the plain "TRINC/1.0".
  const ctgov = createCtgovSupplemental({
    feedFields: true,
    includeHistory: false,
    maxRecords: CENSUS_HARD_CEILING,
    contactEmail: String(process.env.TRINC_CTGOV_CONTACT_EMAIL || "").trim(),
  });
  const retrievedAt = new Date().toISOString();
  console.log(`[graveyard-feed] v${FEED_VERSION} census fetch for "${condition}" at ${retrievedAt}...`);
  const records = await ctgov.searchStoppedTrials({ condition, census: true });
  const census = {
    eligibleTotal: records.eligibleTotal,
    complete: records.censusComplete === true,
    pagesWalked: records.pagesWalked,
    droppedNoNct: records.droppedNoNct,
    droppedDuplicate: records.droppedDuplicate,
    fetchError: records.fetchError === true,
  };
  console.log(`[graveyard-feed] retrieved ${records.length} of ${census.eligibleTotal} record(s); complete=${census.complete}.`);
  if (!census.complete) {
    console.log("[graveyard-feed] WARNING: retrieval is NOT complete; do not publish this as a complete register.");
  }

  const feed = buildTrialGraveyardFeed(records, {
    indication: condition,
    asOf,
    retrievedAt,
    sampleRows: teaserRows,
    census,
  });

  for (const [tier, files] of [["paid", feed.paid], ["free", feed.free]]) {
    const dir = path.join(outDir, tier);
    fs.mkdirSync(dir, { recursive: true });
    for (const [name, content] of Object.entries(files)) {
      fs.writeFileSync(path.join(dir, name), content, "utf8");
    }
  }
  fs.writeFileSync(path.join(outDir, "summary.json"), JSON.stringify(feed.summary, null, 2) + "\n", "utf8");

  const s = feed.summary.stop_reason;
  console.log(`[graveyard-feed] PAID (full): ${feed.summary.paid.total} rows -> ${path.join(outDir, "paid")}`);
  console.log(`[graveyard-feed] FREE (sample): ${feed.summary.free.total} rows -> ${path.join(outDir, "free")}`);
  console.log(`[graveyard-feed] stop reasons: ${s.coded} of ${s.stated} stated coded (${s.coverage_pct}%), ` +
    `${s.unclassified} unclassified, ${s.not_stated} not stated; rules v${s.rules_version}.`);
}

// The feed-refresh check for one staged area (scripts/refresh-graveyard-feeds.sh runs it on every area):
//   - every file of both tiers and summary.json is present;
//   - register.csv has summary.json's paid.total rows, in nct_id order, each nct_id once, and
//     citation-index.csv lists the same nct_ids in the same order;
//   - every register row has the documented columns, lists without a "|" or a repeat inside an item,
//     and stop-reason codes the rules can produce (checkRegisterRows);
//   - the free sample's rows are the first rows of the paid files, byte for byte, with the same header;
//   - no file carries a DrugBank reference (the shipment gate's own check) or a ChEMBL id;
//   - the census is complete, and every sponsor class and date type is one the dictionary documents.
// Rows are counted as lines: the renderer collapses every line break inside a value, so a record is
// always one line, and nct_id is always the first, unquoted field.
function verifyStagedArea(dir) {
  const problems = [];
  const read = (rel) => {
    try {
      return fs.readFileSync(path.join(dir, rel), "utf8");
    } catch {
      problems.push(`missing ${rel}`);
      return null;
    }
  };
  const lines = (text) => (text === null ? null : text.replace(/\n$/, "").split("\n"));

  let summary = null;
  const summaryText = read("summary.json");
  if (summaryText !== null) {
    try {
      summary = JSON.parse(summaryText);
    } catch {
      problems.push("summary.json does not parse");
    }
  }
  const files = {};
  for (const [tier, names] of Object.entries(FEED_FILES)) {
    for (const name of Object.values(names)) files[`${tier}/${name}`] = read(`${tier}/${name}`);
  }
  for (const [rel, text] of Object.entries(files)) {
    if (text !== null) checkShippedText(rel, text, problems);
  }

  const paid = lines(files[`paid/${FEED_FILES.paid.register}`]);
  const paidCitations = lines(files[`paid/${FEED_FILES.paid.citations}`]);
  const free = lines(files[`free/${FEED_FILES.free.register}`]);
  const freeCitations = lines(files[`free/${FEED_FILES.free.citations}`]);
  let rows = null;
  let sampleRows = null;
  if (paid) checkRegisterRows(paid, problems);
  if (paid && summary) {
    rows = paid.length - 1;
    if (rows !== summary.paid.total) problems.push(`register.csv has ${rows} rows; summary.json says ${summary.paid.total}`);
    const ids = paid.slice(1).map((line) => line.split(",")[0]);
    if (ids.join() !== [...ids].sort().join()) problems.push("register.csv is not in nct_id order");
    if (new Set(ids).size !== ids.length) problems.push("register.csv repeats an nct_id");
    if (paidCitations && paidCitations.slice(1).map((line) => line.split(",")[1]).join() !== ids.join()) {
      problems.push("citation-index.csv does not list register.csv's nct_ids, once each, in order");
    }
    if (free) {
      sampleRows = free.length - 1;
      if (sampleRows !== summary.free.total) problems.push(`register-sample.csv has ${sampleRows} rows; summary.json says ${summary.free.total}`);
      if (free[0] !== paid[0]) problems.push("register-sample.csv's header differs from register.csv's");
      if (free.slice(1).join("\n") !== paid.slice(1, 1 + sampleRows).join("\n")) {
        problems.push("register-sample.csv is not the first rows of register.csv");
      }
    }
    if (freeCitations && paidCitations && freeCitations.join("\n") !== paidCitations.slice(0, freeCitations.length).join("\n")) {
      problems.push("citation-index-sample.csv is not the first rows of citation-index.csv");
    }
  }
  if (summary) {
    if (!summary.census || summary.census.complete !== true) problems.push("census is not complete");
    const allowed = (list) => (key) => key === "(empty)" || list.includes(key);
    for (const key of Object.keys(summary.lead_sponsor_class || {}).filter((k) => !allowed(SPONSOR_CLASSES)(k))) {
      problems.push(`undocumented lead_sponsor_class "${key}"`);
    }
    for (const field of ["date_types", "enrollment_types"]) {
      for (const key of Object.keys(summary[field] || {}).filter((k) => !allowed(DATE_TYPES)(k))) {
        problems.push(`undocumented ${field} value "${key}"`);
      }
    }
  }
  return { ok: problems.length === 0, problems, rows, sampleRows, summary };
}

// The listing folder's hand-written copy: each file present, passing the shipped-file checks, carrying the
// entity disclosure verbatim, and stating no price and no refresh schedule.
function verifyListingCopy(dir) {
  const problems = [];
  for (const name of LISTING_COPY) {
    let text;
    try {
      text = fs.readFileSync(path.join(dir, name), "utf8");
    } catch {
      problems.push(`missing ${name}`);
      continue;
    }
    checkShippedText(name, text, problems);
    if (!text.includes(ENTITY_DISCLOSURE)) problems.push(`${name}: the entity disclosure is missing or reworded`);
    if (PRICE.test(text)) problems.push(`${name}: states a price ("${text.match(PRICE)[0]}")`);
    if (SCHEDULE.test(text)) problems.push(`${name}: names a refresh schedule ("${text.match(SCHEDULE)[0]}")`);
  }
  return { ok: problems.length === 0, problems };
}

if (require.main === module) {
  main().catch((err) => { console.error("[graveyard-feed] ERROR:", err && err.message); process.exit(2); });
}

module.exports = { isShippedDataPath, slug, verifyStagedArea, verifyListingCopy };
