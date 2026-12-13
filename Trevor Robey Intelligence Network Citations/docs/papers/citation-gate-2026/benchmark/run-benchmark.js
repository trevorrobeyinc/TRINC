"use strict";
// Seeded-error benchmark for the TRINC citation-integrity gate.
// Paper: docs/papers/citation-gate-2026/paper.md. Ground truth: ./ground-truth.json.
//
// What it runs: the engine's own deterministic checks, unchanged: extraction (citation-extractor.js), the
// grounding cross-check and its floor (citation-gate.js), the Crossref + PubMed retraction screen, registry
// re-resolution (citation-reresolver.js), the attribution check, and the reproducibility manifest's delivery
// decision (reproducibility-manifest.js). No language model is called and nothing in the engine is modified.
//
// Network: live requests to NCBI E-utilities, Crossref, doi.org, ClinicalTrials.gov, ISRCTN, the EU Clinical
// Trials Register, PubChem and UniProt, paced as in production (350 ms between NCBI requests, 110 ms with
// NCBI_API_KEY). The modules are handed a contact label for their request headers and NCBI's email parameter:
// BENCHMARK_CONTACT when the operator sets it, otherwise the generic label "citation-benchmark" (a real run sends
// the engine's configured contact instead). The saved results replace the label in request URLs with <contact>.
// Each registry is asked about each identifier once (plus the engine's own one retry); the report variants reuse
// those answers.
//
// Run from the engine folder:
//   node docs/papers/citation-gate-2026/benchmark/run-benchmark.js
// Output: docs/papers/citation-gate-2026/benchmark/results/<run date>/, or results/<run date>-<label>/ when
// BENCHMARK_LABEL is set (lowercase letters, digits and hyphens). The runner never overwrites a results folder:
// it stops before any network request if the folder exists.

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..", "..", "..", "..");
const engine = (rel) => require(path.join(ROOT, rel));
const { extractCitations, deduplicateCitations, crossCheckCitations, groundingKey } = engine("trinc-bridge/core/citation-extractor.js");
const { checkRetractions, annotateUngrounded, meetsGroundedFloor, effectiveGroundedFloor } = engine("trinc-bridge/core/citation-gate.js");
const { createCitationReresolver, normType, RESOLVER_TABLE_VERSION } = engine("trinc-bridge/mcp/citation-reresolver/citation-reresolver.js");
const { createCrossrefRetraction } = engine("trinc-bridge/mcp/crossref-retraction/crossref-retraction.js");
const { createPubmedRetraction } = engine("trinc-bridge/mcp/pubmed-retraction/pubmed-retraction.js");
const { buildReproducibilityManifest, renderManifestMarkdown } = engine("trinc-bridge/core/reproducibility-manifest.js");

// The production floor, read the way the engine reads it: config/agent-config.json, clamped by the gate.
const agentConfig = JSON.parse(fs.readFileSync(path.join(ROOT, "config", "agent-config.json"), "utf8"));
const FLOOR = effectiveGroundedFloor(agentConfig.minGroundedCitationRatio);

const SECTIONS = [
  { id: "A", title: "Section A: evidence the run retrieved", classes: ["real"] },
  { id: "B", title: "Section B: real records the run did not retrieve", classes: ["real_not_retrieved"] },
  { id: "C", title: "Section C: invented identifiers", classes: ["fabricated"] },
  { id: "D", title: "Section D: retracted work and one retraction notice", classes: ["retracted", "retraction_notice"] },
  { id: "E", title: "Section E: an author and year written beside an identifier", probes: true },
  { id: "F", title: "Section F: edge cases", classes: ["deleted_doi", "not_read"] }
];

// Each variant is one report the gate would judge on its own.
const VARIANTS = {
  clean: ["A"],
  not_retrieved: ["A", "B"],
  fabricated: ["A", "C"],
  retracted: ["A", "D"],
  attribution: ["A", "E"],
  full: ["A", "B", "C", "D", "E", "F"]
};

const SCREENED_TYPES = new Set(["DOI", "PMID", "PMCID"]);
const keyOf = (type, id) => `${normType(type)}:${String(id).toUpperCase()}`;
const splitKey = (s) => { const i = String(s).indexOf(":"); return [String(s).slice(0, i), String(s).slice(i + 1)]; };

function buildReport(sectionIds, gt) {
  const lines = [
    "# Seeded report for the citation-gate benchmark",
    "",
    "This report is synthetic. Each list line holds one identifier in one written form, and ground-truth.json records what is true of each.",
    ""
  ];
  for (const s of SECTIONS.filter((x) => sectionIds.includes(x.id))) {
    lines.push(`## ${s.title}`, "");
    if (s.probes) {
      for (const p of gt.attribution_probes) lines.push(p.text, "");
    } else {
      for (const e of gt.entries.filter((x) => s.classes.includes(x.class))) lines.push(`- ${e.written}`);
      lines.push("");
    }
  }
  return lines.join("\n");
}

// The engine's manifest takes the retraction screen as {checked, retracted_*, cited, unscreened_ids}
// (workflow-engine.js, manifestRetraction). This narrows the one live screen to a variant's identifiers.
function subsetRetraction(r, cites) {
  const has = new Set(cites.map((c) => keyOf(c.type, c.id)));
  const inVariant = (type) => (id) => has.has(keyOf(type, id));
  const unscreened = (r.unscreened_ids || []).filter((s) => has.has(keyOf(...splitKey(s))));
  return {
    checked: unscreened.length === 0,
    retracted_dois: (r.retracted_dois || []).filter(inVariant("DOI")),
    retracted_pmids: (r.retracted_pmids || []).filter(inVariant("PMID")),
    retracted_pmcids: (r.retracted_pmcids || []).filter(inVariant("PMCID")),
    cited: cites.filter((c) => SCREENED_TYPES.has(normType(c.type))).length,
    unscreened_ids: unscreened
  };
}

function expectedFor(e) {
  const base = { extracted: true, retracted: SCREENED_TYPES.has(normType(e.type)) ? false : null };
  switch (e.class) {
    case "real": return { ...base, grounded: true, reresolution: "VERIFIED" };
    case "real_not_retrieved": return { ...base, grounded: false, reresolution: "VERIFIED" };
    case "fabricated": return { ...base, grounded: false, reresolution: e.type === "EudraCT" ? "UNCHECKED" : "UNRESOLVED" };
    case "retracted": return { ...base, grounded: true, reresolution: "VERIFIED", retracted: true };
    case "retraction_notice": return { ...base, grounded: true, reresolution: "VERIFIED" };
    case "deleted_doi": return { ...base, grounded: false, reresolution: "UNRESOLVED" };
    default: return null;
  }
}

function differences(expected, observed) {
  return Object.keys(expected)
    .filter((k) => expected[k] !== null && expected[k] !== observed[k])
    .map((k) => `${k}: expected ${expected[k]}, observed ${observed[k]}`);
}

const tally = (rows, f) => rows.reduce((acc, r) => { const k = String(f(r)); acc[k] = (acc[k] || 0) + 1; return acc; }, {});

function redact(value) {
  return JSON.parse(JSON.stringify(value).replace(/([?&](?:email|mailto)=)[^&"\\\s]+/g, "$1<contact>"));
}

function toCsv(rows) {
  const cols = ["key", "class", "type", "id", "written", "extracted", "grounded", "reresolution", "http_status", "reason",
    "retracted", "unscreened", "editorial_flags", "attribution", "as_expected", "differences"];
  const cell = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cols.join(",")];
  for (const r of rows) {
    lines.push([r.key, r.class, r.type, r.id, r.written, r.observed.extracted, r.observed.grounded, r.observed.reresolution,
      r.observed.http_status, r.observed.reason, r.observed.retracted, r.observed.unscreened, r.observed.editorial_flags.join(";"),
      r.observed.attribution, r.as_expected, r.differences.join("; ")].map(cell).join(","));
  }
  return `${lines.join("\n")}\n`;
}

function engineCommit() {
  try { return execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim(); } catch { return null; }
}

// True when the engine code and its config match the commit above (no local edits).
function engineFilesUnmodified() {
  try {
    return execFileSync("git", ["status", "--porcelain", "--", "trinc-bridge", "config"], { cwd: ROOT, encoding: "utf8" }).trim() === "";
  } catch { return null; }
}

// The engine files that differ from that commit, and a SHA-256 of `git diff HEAD` over them, so a run made on
// uncommitted engine changes still names the code it ran. An untracked file is listed but not hashed.
function engineChanges() {
  try {
    const files = execFileSync("git", ["status", "--porcelain", "--", "trinc-bridge", "config"], { cwd: ROOT, encoding: "utf8" })
      .split("\n").filter(Boolean).map((line) => line.slice(3));
    const diff = execFileSync("git", ["diff", "HEAD", "--", "trinc-bridge", "config"], { cwd: ROOT, encoding: "utf8" });
    return { files, diff_sha256: files.length > 0 ? crypto.createHash("sha256").update(diff).digest("hex") : null };
  } catch { return { files: null, diff_sha256: null }; }
}

async function main() {
  const gt = JSON.parse(fs.readFileSync(path.join(__dirname, "ground-truth.json"), "utf8"));
  const events = [];
  const logger = { info() {}, warn: (o) => events.push({ level: "warn", ...o }), error: (o) => events.push({ level: "error", ...o }) };
  const ncbiApiKey = process.env.NCBI_API_KEY || "";
  const minRequestIntervalMs = ncbiApiKey ? 110 : 350;
  // The modules fall back to the engine's configured contact when none is passed, so the benchmark always passes one.
  const contact = process.env.BENCHMARK_CONTACT || "citation-benchmark";

  const texts = Object.fromEntries(Object.entries(VARIANTS).map(([name, secs]) => [name, buildReport(secs, gt)]));
  const checkable = gt.entries.filter((e) => e.class !== "not_read");
  const retrievedEntries = gt.entries.filter((e) => e.retrieved === true);
  const knownIds = retrievedEntries.map((e) => e.id);
  const knownKeys = retrievedEntries.map((e) => groundingKey({ type: e.type, id: e.id }));
  const knownKeySet = new Set(knownKeys);

  // 1. Extraction (offline).
  const extractedFull = deduplicateCitations(extractCitations(texts.full));
  const extractedKeys = new Set(extractedFull.map((c) => keyOf(c.type, c.id)));
  const truthKeys = new Set(checkable.map((e) => keyOf(e.type, e.id)));
  const unexpected = extractedFull.filter((c) => !truthKeys.has(keyOf(c.type, c.id)));
  const notRead = gt.entries.filter((e) => e.class === "not_read")
    .map((e) => ({ key: e.key, written: e.written, extracted: extractCitations(`${e.written}\n`) }));

  // 2. Live checks, once for the full report. The results folder is settled first, so a run that would
  // overwrite earlier results stops before it asks any registry.
  const startedAt = new Date().toISOString();
  const label = process.env.BENCHMARK_LABEL || "";
  if (label && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(label)) {
    throw new Error(`BENCHMARK_LABEL must be lowercase letters, digits and single hyphens: ${JSON.stringify(label)}`);
  }
  const outDir = path.join(__dirname, "results", label ? `${startedAt.slice(0, 10)}-${label}` : startedAt.slice(0, 10));
  if (fs.existsSync(outDir)) {
    throw new Error(`${path.relative(ROOT, outDir)} exists; set BENCHMARK_LABEL to write a new folder`);
  }
  const reresolver = createCitationReresolver({ logger, contactEmail: contact, ncbiApiKey, minRequestIntervalMs });
  const reresolved = await reresolver.resolveAll(extractedFull);
  const crossref = createCrossrefRetraction({ logger, contactEmail: contact });
  const pubmed = createPubmedRetraction({ logger, contactEmail: contact, ncbiApiKey, minRequestIntervalMs });
  const retraction = await checkRetractions(texts.full, crossref.checkDois, pubmed.checkPmids,
    pubmed.resolveDoisToPmids, pubmed.resolvePmcidsToIds);
  const liveDoneAt = new Date().toISOString();

  // 3. Each variant, and each one-identifier sweep, judged as its own report.
  // The engine's precedence (workflow-engine.js): the citation gate stops a run that cites retracted work
  // (PHASE30_CITATION_RETRACTED, whatever its grounded share) or whose grounded share is below the floor
  // (PHASE30_CITATION_UNVERIFIED). Only a run that passes the gate reaches re-resolution, where a BLOCK stops it
  // (PHASE30_CITATION_UNRESOLVED). The manifest decision is computed for every report anyway, to show what
  // re-resolution alone would decide.
  const STOPS = {
    PHASE30_CITATION_RETRACTED: "citation gate: retracted work cited",
    PHASE30_CITATION_NONE: "citation gate: no citations",
    PHASE30_CITATION_UNVERIFIED: "citation gate: grounded share below the floor",
    PHASE30_CITATION_UNRESOLVED: "re-resolution: an UNRESOLVED identifier"
  };
  async function judge(name, text) {
    const cites = deduplicateCitations(extractCitations(text));
    const keys = new Set(cites.map((c) => keyOf(c.type, c.id)));
    const x = crossCheckCitations(text, knownIds, { knownKeys });
    const gateVerdict = x.total === 0 ? "NO_CITATIONS"
      : meetsGroundedFloor(x.verified_count, x.total, FLOOR) ? "PASS" : "UNVERIFIED";
    const rows = reresolved.filter((r) => keys.has(keyOf(r.type, r.id)));
    const attribution = await reresolver.checkAttributions(rows, text);
    const retr = subsetRetraction(retraction, cites);
    const manifest = buildReproducibilityManifest({
      reresolved: rows,
      attribution,
      retraction: retr,
      gate: { cited: x.total, grounded: x.verified_count, ungrounded: x.unverified_count, grounded_ratio: x.verified_ratio,
        min_grounded_ratio: FLOOR, hardFail: false },
      groundedKeys: knownKeys,
      reresolutionCompleted: true,
      meta: { reportId: `benchmark-${name}`, deliveryId: `benchmark-${name}`, resolverTableVersion: RESOLVER_TABLE_VERSION,
        asOf: startedAt.slice(0, 10), startedAt, completedAt: liveDoneAt }
    });
    const retractedCount = retr.retracted_dois.length + retr.retracted_pmids.length + retr.retracted_pmcids.length;
    const stopCode = retractedCount > 0 ? "PHASE30_CITATION_RETRACTED"
      : gateVerdict === "NO_CITATIONS" ? "PHASE30_CITATION_NONE"
        : gateVerdict !== "PASS" ? "PHASE30_CITATION_UNVERIFIED"
          : manifest.summary.delivery_decision === "BLOCK" ? "PHASE30_CITATION_UNRESOLVED" : null;
    const record = {
      cited: x.total,
      grounded: x.verified_count,
      ungrounded: x.unverified_count,
      grounded_ratio: x.verified_ratio,
      floor: FLOOR,
      gate_verdict: gateVerdict,
      ungrounded_ids: x.unverified.map((c) => `${c.type}:${c.id}`),
      retracted_cited: retractedCount,
      retraction_screen_complete: retr.checked,
      reresolution_counts: manifest.summary.counts,
      manifest_decision: manifest.summary.delivery_decision,
      block_reasons: manifest.summary.block_reasons,
      flag_reasons: manifest.summary.flag_reasons,
      outcome: stopCode ? "STOPPED" : manifest.summary.delivery_decision,
      stop_code: stopCode,
      stops_at: stopCode ? STOPS[stopCode] : null
    };
    return { record, manifest, attribution, unverified: x.unverified };
  }

  const variants = {};
  const manifests = {};
  const attributionByVariant = {};
  let annotatedNotRetrieved = "";
  for (const [name, text] of Object.entries(texts)) {
    const j = await judge(name, text);
    variants[name] = { sections: VARIANTS[name], ...j.record };
    manifests[name] = j.manifest;
    attributionByVariant[name] = j.attribution;
    if (name === "not_retrieved") annotatedNotRetrieved = annotateUngrounded(text, j.unverified);
  }

  // One seeded identifier at a time, added to section A: which layer catches a single bad citation that leaves
  // the grounded share above the floor.
  const SWEEP_CLASSES = ["real_not_retrieved", "fabricated", "retracted", "retraction_notice", "deleted_doi"];
  const sweeps = [];
  for (const e of gt.entries.filter((x) => SWEEP_CLASSES.includes(x.class))) {
    const text = `${texts.clean}\n## Section S: one seeded identifier\n\n- ${e.written}\n`;
    const { record } = await judge(`sweep-${e.key}`, text);
    sweeps.push({ key: e.key, class: e.class, type: e.type, id: e.id, grounded_ratio: record.grounded_ratio,
      gate_verdict: record.gate_verdict, manifest_decision: record.manifest_decision, block_reasons: record.block_reasons,
      flag_reasons: record.flag_reasons, outcome: record.outcome, stop_code: record.stop_code });
  }

  // 4. Per-identifier results against the ground truth.
  const rowByKey = new Map(reresolved.map((r) => [keyOf(r.type, r.id), r]));
  const retractedKeys = new Set([
    ...(retraction.retracted_dois || []).map((d) => keyOf("DOI", d)),
    ...(retraction.retracted_pmids || []).map((p) => keyOf("PMID", p)),
    ...(retraction.retracted_pmcids || []).map((p) => keyOf("PMCID", p))
  ]);
  const unscreenedKeys = new Set((retraction.unscreened_ids || []).map((s) => keyOf(...splitKey(s))));
  const fullAttribution = new Map(((attributionByVariant.full && attributionByVariant.full.results) || [])
    .map((a) => [keyOf(a.type, a.id), a]));
  const perId = checkable.map((e) => {
    const k = keyOf(e.type, e.id);
    const row = rowByKey.get(k) || null;
    const screened = SCREENED_TYPES.has(normType(e.type));
    const observed = {
      extracted: extractedKeys.has(k),
      grounded: extractedKeys.has(k) ? knownKeySet.has(groundingKey({ type: e.type, id: e.id })) : null,
      reresolution: row ? row.status : null,
      http_status: row ? row.http_status : null,
      reason: row && row.evidence ? (row.evidence.reason || null) : null,
      retracted: screened ? retractedKeys.has(k) : null,
      unscreened: screened ? unscreenedKeys.has(k) : null,
      editorial_flags: (retraction.editorial_flags || []).filter((f) => keyOf(...splitKey(f.id)) === k).map((f) => f.type),
      attribution: fullAttribution.has(k) ? fullAttribution.get(k).status : null
    };
    const expected = expectedFor(e);
    const diffs = differences(expected, observed);
    return { key: e.key, class: e.class, type: e.type, id: e.id, written: e.written, truth: e.truth, expected, observed,
      as_expected: diffs.length === 0, differences: diffs, evidence: row ? row.evidence : null, resolved_url: row ? row.resolved_url : null };
  });

  const byClass = (cls) => perId.filter((p) => p.class === cls);
  const probes = gt.attribution_probes.map((p) => {
    const a = fullAttribution.get(keyOf(p.type, p.id));
    return { key: p.key, id: p.id, expected: p.expected, observed: a ? a.status : null, written: a ? (a.written || null) : null,
      registry_label: a ? (a.registry_label || null) : null, as_expected: Boolean(a && a.status === p.expected) };
  });
  const summary = {
    run_date: startedAt.slice(0, 10),
    identifiers_checked: perId.length,
    as_expected: perId.filter((p) => p.as_expected).length,
    extraction: {
      read: perId.filter((p) => p.observed.extracted).length,
      of: perId.length,
      not_read_forms_extracted: notRead.filter((n) => n.extracted.length > 0).length,
      not_read_forms: notRead.length,
      unexpected_extractions: unexpected.map((c) => `${c.type}:${c.id}`)
    },
    grounding: {
      real_grounded: byClass("real").filter((p) => p.observed.grounded === true).length,
      real: byClass("real").length,
      real_not_retrieved_ungrounded: byClass("real_not_retrieved").filter((p) => p.observed.grounded === false).length,
      real_not_retrieved: byClass("real_not_retrieved").length,
      fabricated_ungrounded: byClass("fabricated").filter((p) => p.observed.grounded === false).length,
      fabricated: byClass("fabricated").length
    },
    reresolution: {
      real: tally(byClass("real"), (p) => p.observed.reresolution),
      real_not_retrieved: tally(byClass("real_not_retrieved"), (p) => p.observed.reresolution),
      fabricated: tally(byClass("fabricated"), (p) => p.observed.reresolution),
      fabricated_by_type: Object.fromEntries([...new Set(byClass("fabricated").map((p) => p.type))]
        .map((t) => [t, tally(byClass("fabricated").filter((p) => p.type === t), (p) => p.observed.reresolution)])),
      retracted: tally(byClass("retracted"), (p) => p.observed.reresolution),
      retraction_notice: tally(byClass("retraction_notice"), (p) => p.observed.reresolution),
      deleted_doi: tally(byClass("deleted_doi"), (p) => p.observed.reresolution),
      unchecked_reasons: tally(perId.filter((p) => p.observed.reresolution === "UNCHECKED"), (p) => `${p.type}:${p.observed.reason}`)
    },
    retraction: {
      retracted_flagged: byClass("retracted").filter((p) => p.observed.retracted === true).length,
      retracted: byClass("retracted").length,
      by_type: tally(byClass("retracted"), (p) => `${p.type}:${p.observed.retracted ? "flagged" : "missed"}`),
      notice_flagged_as_retracted: byClass("retraction_notice").some((p) => p.observed.retracted === true),
      false_flags_on_real: perId.filter((p) => ["real", "real_not_retrieved"].includes(p.class) && p.observed.retracted === true).length,
      screen_complete: Boolean(retraction.checked),
      unscreened_ids: retraction.unscreened_ids || [],
      editorial_flags: retraction.editorial_flags || []
    },
    attribution: probes,
    variants: Object.fromEntries(Object.entries(variants).map(([n, v]) => [n, {
      outcome: v.outcome, stop_code: v.stop_code, gate_verdict: v.gate_verdict, grounded_ratio: v.grounded_ratio,
      manifest_decision: v.manifest_decision, block_reasons: v.block_reasons, flag_reasons: v.flag_reasons
    }])),
    sweeps: Object.fromEntries(SWEEP_CLASSES.map((cls) => {
      const s = sweeps.filter((x) => x.class === cls);
      return [cls, {
        n: s.length,
        outcomes: tally(s, (x) => x.stop_code || x.outcome),
        flag_reasons: tally(s.flatMap((x) => (x.flag_reasons.length ? x.flag_reasons : ["none"])), (f) => f),
        grounded_ratio_range: s.length ? [Math.min(...s.map((x) => x.grounded_ratio)), Math.max(...s.map((x) => x.grounded_ratio))] : null
      }];
    })),
    not_as_expected: perId.filter((p) => !p.as_expected).map((p) => ({ key: p.key, type: p.type, id: p.id, differences: p.differences }))
  };

  const changes = engineChanges();
  const runInfo = {
    started_at: startedAt,
    live_checks_completed_at: liveDoneAt,
    finished_at: new Date().toISOString(),
    node: process.version,
    label: label || null,
    engine_commit: engineCommit(),
    engine_files_unmodified: engineFilesUnmodified(),
    engine_modified_files: changes.files,
    engine_diff_sha256: changes.diff_sha256,
    resolver_table_version: RESOLVER_TABLE_VERSION,
    grounded_floor: FLOOR,
    ncbi_api_key_used: Boolean(ncbiApiKey),
    ncbi_min_request_interval_ms: minRequestIntervalMs,
    contact: process.env.BENCHMARK_CONTACT ? "set by the operator (BENCHMARK_CONTACT)" : "generic label (citation-benchmark)",
    redaction: "The contact address in request URLs (email=, mailto=) is replaced with <contact>.",
    logged_events: events.length,
    events
  };

  fs.mkdirSync(path.join(outDir, "variants"), { recursive: true });
  const write = (name, data) => fs.writeFileSync(path.join(outDir, name), typeof data === "string" ? data : `${JSON.stringify(redact(data), null, 2)}\n`);
  for (const [name, text] of Object.entries(texts)) write(path.join("variants", `${name}.md`), text);
  write("seeded-report.md", texts.full);
  write("report-annotated-not-retrieved.md", annotatedNotRetrieved);
  write("per-identifier.json", perId);
  write("per-identifier.csv", toCsv(redact(perId)));
  write("variants.json", variants);
  write("sweeps.json", sweeps);
  write("retraction-screen.json", retraction);
  write("manifest-full.json", manifests.full);
  write("manifest-full.md", JSON.parse(JSON.stringify(redact({ md: renderManifestMarkdown(manifests.full) }))).md);
  write("summary.json", summary);
  write("run-info.json", runInfo);

  process.stdout.write(`${JSON.stringify(redact(summary), null, 2)}\nresults: ${outDir}\n`);
}

main().catch((err) => {
  process.stderr.write(`benchmark failed: ${err && err.stack ? err.stack : err}\n`);
  process.exitCode = 1;
});
