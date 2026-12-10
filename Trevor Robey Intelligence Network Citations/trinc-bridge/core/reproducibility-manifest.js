"use strict";

// reproducibility-manifest.js — assembles ONE delivery artifact + delivery decision from:
//   (a) citation-reresolver results (live re-resolution at delivery),
//   (b) the existing crossref-retraction screen output, and
//   (c) the existing citation-gate ground-truth cross-check.
// Produces the Reproducibility Manifest (JSON) + a human Markdown render, and the truthful
// delivery_decision that controls which strength of public claim the packager may emit.
//
// Delivery-decision policy (fail-closed on CLAIMS, fail-soft on infrastructure). ONLY BLOCK stops a
// report from shipping; DELIVER and DELIVER_WITH_FLAGS BOTH ship — the difference is purely which
// strength of public claim the packager may emit. So `block_reasons` is reserved for HARD stops; a
// soft disclosure that merely restricts the claim goes in `flag_reasons` (Q8 — a report that ships
// must never list a "block reason").
//   BLOCK              — hard stop, does NOT ship: any UNRESOLVED citation (a live registry says the id
//                        does not exist = the fabrication signature), any retracted DOI/PMID, or a
//                        gate hard-fail.
//   DELIVER_WITH_FLAGS — SHIPS with a restricted claim, for any of four flag_reasons:
//                        "unchecked_over_threshold" — unchecked_ratio > max_unchecked_ratio: some ids
//                        could not be re-resolved (the reason is recorded per id);
//                        "attribution_mismatch" (2026-11-04) — every id may be VERIFIED, but the
//                        author or year written beside one or more of them is not the registry's
//                        (citation-attribution.js). Operator decision: flag and mark inline, never block;
//                        "retraction_screen_incomplete" (T1-7, 2026-11-14) — the retraction screen could
//                        not screen every cited DOI and PMID; the unscreened ids are named;
//                        "numeral_mismatch" (2026-12-08) — a count the report states about the design-
//                        benchmark cohort ("14 of 20 trials use ALSFRS-R") is not the count computed
//                        from the cohort's own records (numeral-check.js, fact-compiler.js). Flag and
//                        mark inline, never block, like the attribution check.
//   DELIVER            — SHIPS; the full-strength "every cited id independently re-resolved" claim is
//                        allowed ONLY at 100% VERIFIED (0 unresolved, 0 unchecked, no retractions,
//                        gate passes) AND no attribution or number mismatch.
// Q8 policy: max_unchecked_ratio defaults to 0, and this is DOCTRINE-REQUIRED, not a tunable quality
// dial — the full-strength DELIVER claim asserts "every id was re-resolved," so any tolerance > 0
// would let that claim appear when it is untrue (a label overclaim). To earn more clean DELIVERs,
// make the re-resolver more resilient (retry transient timeouts) — never lower this bar.

const DECISION = Object.freeze({ DELIVER: "DELIVER", DELIVER_WITH_FLAGS: "DELIVER_WITH_FLAGS", BLOCK: "BLOCK" });
const NETWORK_UNCHECKED = new Set(["network_error", "timeout", "rate_limited", "http_5xx"]);

function round3(n) { return Math.round((Number(n) || 0) * 1000) / 1000; }

function buildReproducibilityManifest(input = {}) {
  const reresolved = Array.isArray(input.reresolved) ? input.reresolved : [];
  const retraction = input.retraction || { checked: false, retracted_dois: [] };
  const gate = input.gate || null;
  const meta = input.meta || {};
  const thresholds = {
    // Q8: 0 is doctrine-required (see header) — any unchecked id forfeits the full-strength DELIVER
    // claim. Overridable via input.thresholds for tests; a production value > 0 would overclaim.
    max_unchecked_ratio: Number.isFinite(input.thresholds && input.thresholds.max_unchecked_ratio)
      ? input.thresholds.max_unchecked_ratio : 0,
    block_on_unresolved: input.thresholds && input.thresholds.block_on_unresolved === false ? false : true,
  };
  const groundedIds = input.groundedIds
    ? new Set([...input.groundedIds].map((x) => String(x).toUpperCase()))
    : null;
  // T1-5 (2026-11-14): TYPE:ID keys of the retrieved identifiers. When present, grounded_in_run is
  // decided by type as well as number, the same rule the citation gate used; else by id alone.
  const groundedKeys = Array.isArray(input.groundedKeys)
    ? new Set(input.groundedKeys.map((x) => String(x).toUpperCase()))
    : null;
  const groundedInRun = (r) => {
    if (groundedKeys) return groundedKeys.has(`${r.type}:${r.id}`.toUpperCase());
    return groundedIds ? groundedIds.has(String(r.id).toUpperCase()) : null;
  };

  // Attribution check (citation-attribution.js, 2026-11-04): optional, so a manifest built without it
  // is byte-identical to before. When present, each DOI/PMID carries what the report wrote beside it
  // and what the registry lists.
  const attribution = input.attribution && typeof input.attribution === "object" ? input.attribution : null;
  const attributionById = new Map();
  if (attribution && Array.isArray(attribution.results)) {
    for (const a of attribution.results) {
      if (a && a.id) attributionById.set(`${a.type}:${String(a.id).toUpperCase()}`, a);
    }
  }

  // Number check (numeral-check.js, 2026-12-08): optional for the same reason, and passed only when the
  // engine ran it (a design-benchmark cohort reached a section's prompt).
  const numeralCheck = input.numeralCheck && typeof input.numeralCheck === "object" ? input.numeralCheck : null;
  const numeralMismatches = numeralCheck && Array.isArray(numeralCheck.results)
    ? numeralCheck.results.filter((r) => r && r.status === "mismatch")
    : [];

  const citations = reresolved.map((r) => {
    const c = {
      id: r.id,
      type: r.type,
      status: r.status,
      resolver_type: r.resolver_type || "primary",
      resolved_url: r.resolved_url || null,
      http_status: r.http_status == null ? null : r.http_status,
      checked_at: r.checked_at || null,
      evidence: r.evidence || {},
      grounded_in_run: groundedInRun(r),
      attempts: r.attempts || 1,
    };
    // T2-6 (2026-11-16): the deliverables the identifier appears in ("report", "graveyard-memo",
    // "design-benchmark"), when the engine tagged them. Absent on an untagged row, as before.
    if (Array.isArray(r.sections) && r.sections.length > 0) c.sections = r.sections.map(String);
    const a = attributionById.get(`${r.type}:${String(r.id).toUpperCase()}`);
    if (a) {
      c.attribution = {
        status: a.status,
        reason: a.reason || null,
        written: a.written || null,
        registry_label: a.registry_label || null,
      };
    }
    return c;
  });

  const counts = { total: citations.length, verified: 0, unresolved: 0, unchecked: 0 };
  const by_type = {};
  for (const c of citations) {
    const bucket = c.status === "VERIFIED" ? "verified" : c.status === "UNRESOLVED" ? "unresolved" : "unchecked";
    counts[bucket] += 1;
    if (!by_type[c.type]) by_type[c.type] = { total: 0, verified: 0, unresolved: 0, unchecked: 0 };
    by_type[c.type].total += 1;
    by_type[c.type][bucket] += 1;
  }
  // T2-6: the same counts per deliverable, so the report's own figures stay report-only while the
  // decision below still judges every row (an UNRESOLVED memo NCT blocks like any other id). An
  // identifier in more than one deliverable is counted in each; an untagged row counts as the report's.
  // Present only when some row carries sections, so every manifest built without them is unchanged.
  let by_section = null;
  if (citations.some((c) => Array.isArray(c.sections))) {
    by_section = {};
    for (const c of citations) {
      const bucket = c.status === "VERIFIED" ? "verified" : c.status === "UNRESOLVED" ? "unresolved" : "unchecked";
      for (const sec of (Array.isArray(c.sections) ? c.sections : ["report"])) {
        if (!by_section[sec]) by_section[sec] = { total: 0, verified: 0, unresolved: 0, unchecked: 0 };
        by_section[sec].total += 1;
        by_section[sec][bucket] += 1;
      }
    }
  }

  const verified_ratio = counts.total ? round3(counts.verified / counts.total) : 0;
  const unresolved_ratio = counts.total ? round3(counts.unresolved / counts.total) : 0;
  const unchecked_ratio = counts.total ? round3(counts.unchecked / counts.total) : 0;

  const offline = counts.total > 0
    && counts.unchecked === counts.total
    && citations.every((c) => NETWORK_UNCHECKED.has((c.evidence && c.evidence.reason) || ""));

  // Retractions are screened per identifier class (DOIs via Crossref, PMIDs via PubMed, and since T2-16
  // PMCIDs through their PMC record's PMID or DOI). Keep the classes distinct: merging them into
  // `retracted_dois` mislabels a retracted PMID as a DOI in a customer-facing, checksum-sealed document.
  // Any class blocks delivery.
  const retracted_dois = Array.isArray(retraction.retracted_dois) ? retraction.retracted_dois : [];
  const retracted_pmids = Array.isArray(retraction.retracted_pmids) ? retraction.retracted_pmids : [];
  const retracted_pmcids = Array.isArray(retraction.retracted_pmcids) ? retraction.retracted_pmcids : [];
  const block_reasons = [];
  const flag_reasons = []; // Q8: soft disclosures that RESTRICT the claim but still SHIP (never block)
  if (thresholds.block_on_unresolved && counts.unresolved > 0) block_reasons.push("unresolved_present");
  if (retracted_dois.length > 0) block_reasons.push("retracted_doi");
  if (retracted_pmids.length > 0) block_reasons.push("retracted_pmid");
  if (retracted_pmcids.length > 0) block_reasons.push("retracted_pmcid");
  if (gate && gate.hardFail) block_reasons.push("gate_fail");

  // An attribution mismatch is a soft disclosure (operator decision 2026-11-04: flag and mark inline,
  // never block): the identifier is real and grounded, the author or year written beside it is not
  // the registry's. It restricts the claim exactly like an unchecked id does.
  const attributionMismatches = attribution && Array.isArray(attribution.results)
    ? attribution.results.filter((a) => a && (a.status === "author_mismatch" || a.status === "year_mismatch"))
    : [];

  let delivery_decision;
  if (block_reasons.length > 0) {
    delivery_decision = DECISION.BLOCK;
  } else {
    // T1-6 (2026-11-14): decided on integers, like the citation gate. unchecked_ratio is rounded to
    // three decimals for display, so comparing it read 1 UNCHECKED id in 2,001 or more as 0 and earned
    // the full-strength DELIVER that Q8 says any UNCHECKED id forfeits. With the doctrine ceiling of 0
    // this is exactly `counts.unchecked > 0`.
    const uncheckedOverCeiling = thresholds.max_unchecked_ratio === 0
      ? counts.unchecked > 0
      : counts.unchecked * 1000 > Math.round(thresholds.max_unchecked_ratio * 1000) * counts.total;
    if (uncheckedOverCeiling) flag_reasons.push("unchecked_over_threshold");
    if (attributionMismatches.length > 0) flag_reasons.push("attribution_mismatch");
    if (numeralMismatches.length > 0) flag_reasons.push("numeral_mismatch");
    // T1-7 (2026-11-14): a retraction screen that could not screen every cited DOI and PMID forfeits
    // the full-strength DELIVER claim. It is a FLAG, never a block (fail-soft on coverage,
    // SYSTEM-REALITY.md): the unscreened ids are named in the manifest and the integrity ledger.
    // Only a screen result the caller passed is judged; a manifest built without one is unchanged.
    if (input.retraction && input.retraction.checked === false) flag_reasons.push("retraction_screen_incomplete");
    delivery_decision = flag_reasons.length > 0 ? DECISION.DELIVER_WITH_FLAGS : DECISION.DELIVER;
  }

  const summary = {
    report_id: meta.reportId || null,
    delivery_id: meta.deliveryId || null,
    engine_version: meta.engineVersion || null,
    resolver_table_version: meta.resolverTableVersion || null,
    as_of: meta.asOf || null,
    verification_started_at: meta.startedAt || null,
    verification_completed_at: meta.completedAt || null,
    counts,
    by_type,
    ...(by_section ? { by_section } : {}),
    verified_ratio,
    unresolved_ratio,
    unchecked_ratio,
    delivery_decision,
    block_reasons,
    flag_reasons,
    retraction_screen: {
      checked: Boolean(retraction.checked),
      retracted_dois,
      retracted_pmids,
      // T2-16: present only when a cited PMCID was found retracted, so every other manifest is unchanged.
      ...(retracted_pmcids.length > 0 ? { retracted_pmcids } : {}),
      // T1-7: which cited DOIs, PMIDs and (T2-16) PMCIDs could not be screened, of how many.
      ...(Array.isArray(retraction.unscreened_ids) ? { unscreened_ids: retraction.unscreened_ids } : {}),
      ...(Number.isFinite(retraction.cited) ? { cited: retraction.cited } : {})
    },
    gate_crosscheck: gate
      ? {
          cited: gate.cited == null ? null : gate.cited,
          grounded: gate.grounded == null ? null : gate.grounded,
          ungrounded: gate.ungrounded == null ? null : gate.ungrounded,
          grounded_ratio: gate.grounded_ratio == null ? null : gate.grounded_ratio,
          min_grounded_ratio: gate.min_grounded_ratio == null ? null : gate.min_grounded_ratio,
        }
      : null,
    thresholds,
    environment: { offline },
    // T1-8 (2026-11-14): false only on the fallback manifest the engine builds when the re-resolution
    // pass crashed (every id UNCHECKED, reason "reresolution_error"); delivery refuses it. Present only
    // when the caller says, so a manifest built without it is unchanged (older manifests lack it).
    ...(typeof input.reresolutionCompleted === "boolean" ? { reresolution_completed: input.reresolutionCompleted } : {}),
  };
  // Recorded when the check ran over at least one DOI / PMID, or when it could not run at all. A
  // report with no DOI or PMID (the business lane's WEB / SEC / statistics ids) gets no section.
  const attributionCited = attribution && attribution.counts && Number.isFinite(attribution.counts.cited)
    ? attribution.counts.cited : 0;
  if (attribution && (attribution.checked !== true || attributionCited > 0)) {
    summary.attribution_check = {
      checked: attribution.checked === true,
      counts: attribution.counts || null,
      mismatches: attributionMismatches.map((a) => ({
        id: a.id,
        type: a.type,
        kind: a.status,
        written: a.written || null,
        registry_label: a.registry_label || null,
      })),
      // Lines actually marked in the shipped sections; set by the engine after annotation.
      marked_lines: Number.isFinite(attribution.marked_lines) ? attribution.marked_lines : null,
      // A fixed reason code only — never an exception message — because this file ships.
      error: attribution.error ? String(attribution.error) : null,
    };
  }
  if (numeralCheck) {
    const notChecked = Array.isArray(numeralCheck.unmatched) ? numeralCheck.unmatched : [];
    summary.numeral_check = {
      checked: numeralCheck.checked === true,
      counts: numeralCheck.counts || null,
      // Every count the check could match to a fact, consistent or not, with the fact it was compared to.
      results: (Array.isArray(numeralCheck.results) ? numeralCheck.results : []).map(numeralRow),
      // Counts it could not match to one fact, each with its reason; capped, since a long report has many.
      not_checked: notChecked.slice(0, NOT_CHECKED_CAP).map((r) => ({
        section: r.section || null,
        line: Number.isFinite(r.line) ? r.line : null,
        stated: r.stated || null,
        excerpt: r.excerpt || null,
        reason: r.reason || null,
      })),
      ...(notChecked.length > NOT_CHECKED_CAP ? { not_checked_omitted: notChecked.length - NOT_CHECKED_CAP } : {}),
      // Marks actually written into the shipped sections; set by the engine after annotation.
      marks_written: Number.isFinite(numeralCheck.marks_written) ? numeralCheck.marks_written : null,
      error: numeralCheck.error ? String(numeralCheck.error) : null,
    };
  }

  return { citations, summary };
}

const NOT_CHECKED_CAP = 40;

function numeralRow(r) {
  const f = r && r.fact ? r.fact : null;
  return {
    section: r.section || null,
    line: Number.isFinite(r.line) ? r.line : null,
    form: r.form || null,
    stated: r.stated || null,
    excerpt: r.excerpt || null,
    status: r.status || null,
    fact: f
      ? { id: f.id || null, label: f.label || null, n: f.n, m: f.m, frame: f.frame || null, nct_ids: Array.isArray(f.nct_ids) ? f.nct_ids : [] }
      : null,
  };
}

// A markdown table cell from report or registry text: no pipe, bracket or line break can split the row or
// open a link.
function cell(s, max = 160) {
  const t = String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f|[\]<>]/g, " ").replace(/[*`]/g, "").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

const NUMERAL_REASONS = {
  about_stopped_trials: "about stopped trials, which the cohort excludes",
  narrowed_denominator: "counted within a narrower group than the cohort",
  no_counted_field_named: "names no field the registry records count",
  several_fields_named: "names more than one countable field",
  denominator_not_this_count: "its denominator is not one this cohort has",
  several_values_named: "names more than one value of a field",
  qualified_count: "a qualified count (\"only\", \"alone\")",
  several_frames: "fits more than one denominator",
  no_frame: "no denominator fits",
};

function renderManifestMarkdown(manifest) {
  const m = manifest || {};
  const s = m.summary || {};
  const c = s.counts || { total: 0, verified: 0, unresolved: 0, unchecked: 0 };
  const lines = [];
  lines.push("# Reproducibility Manifest");
  lines.push("");
  lines.push(`Delivery decision: **${s.delivery_decision || "n/a"}**`
    + (Array.isArray(s.block_reasons) && s.block_reasons.length ? ` — blocked: ${s.block_reasons.join(", ")}` : "")
    + (Array.isArray(s.flag_reasons) && s.flag_reasons.length ? ` — flags: ${s.flag_reasons.join(", ")}` : ""));
  const flags = Array.isArray(s.flag_reasons) ? s.flag_reasons : [];
  // T1-8: a crashed re-resolution pass looked nothing up; say exactly that, never "a network limit".
  if (s.reresolution_completed === false) {
    lines.push("> Re-resolution did not complete this run; no identifier was looked up. Every cited identifier below is UNCHECKED (reason: reresolution_error), and this report is not cleared for delivery until the order is re-run.");
  }
  // The re-resolution explanation belongs to the unchecked flag only (T1-7: a flag may now come from
  // the retraction screen instead, and that is not a re-resolution limit). T1-9 (2026-11-14): it
  // names the real reasons, and says "fully GROUNDED" only when no cited id was left untraced; it used
  // to print both unconditionally.
  if (s.delivery_decision === "DELIVER_WITH_FLAGS" && flags.includes("unchecked_over_threshold") && s.reresolution_completed !== false) {
    const reasons = {};
    for (const cit of (m.citations || [])) {
      if (cit.status !== "VERIFIED" && cit.status !== "UNRESOLVED") {
        const reason = (cit.evidence && cit.evidence.reason) || "unknown";
        reasons[reason] = (reasons[reason] || 0) + 1;
      }
    }
    const allNetwork = Object.keys(reasons).every((r) => NETWORK_UNCHECKED.has(r));
    const why = allNetwork
      ? "some cited identifiers could not be independently re-resolved when this report was assembled (a network/throttle limit at re-resolution, NOT a defect)."
      : `some cited identifiers could not be independently re-resolved when this report was assembled. UNCHECKED by reason: ${Object.entries(reasons).sort(([a], [b]) => a.localeCompare(b)).map(([r, n]) => `${r}: ${n}`).join(", ")}.`;
    const gc = s.gate_crosscheck || null;
    const grounding = !gc || !Number.isFinite(gc.ungrounded)
      ? ""
      : gc.ungrounded === 0
        ? " The report remains fully GROUNDED — every cited id was present in the runtime-fetched evidence."
        : ` ${gc.ungrounded} of ${gc.cited} cited identifiers were not found in the retrieved evidence and are flagged [UNVERIFIED] in the report.`;
    // Tier 1 review (2026-11-14): this is the ENGINE's decision. The delivery tools apply checks of
    // their own (scripts/_delivery-checks.js), so the line no longer says what alone "blocks delivery".
    lines.push(`> The engine's decision lets this report ship with flags. DELIVER_WITH_FLAGS means ${why}${grounding} In the engine's decision only an UNRESOLVED id (a live registry says it does not exist) or a retraction blocks; the delivery tools run their own checks as well (for example, they refuse any ChEMBL identifier).`);
  }
  if (s.delivery_decision === "DELIVER_WITH_FLAGS" && flags.includes("attribution_mismatch")) {
    const ac = s.attribution_check || {};
    const k = ac.counts || {};
    const n = Number.isFinite(k.mismatched_works) && k.mismatched_works > 0
      ? k.mismatched_works
      : (Array.isArray(ac.mismatches) ? ac.mismatches.length : 0);
    const where = Number.isFinite(ac.marked_lines) && ac.marked_lines > 0
      ? "marked [ATTRIBUTION MISMATCH] in the report and listed"
      : "listed";
    lines.push(`> The engine's decision lets this report ship with a flag: ${n} cited work${n === 1 ? "" : "s"} resolve${n === 1 ? "s" : ""} to a real record, but the author or year written beside ${n === 1 ? "it" : "them"} is not the record's. ${n === 1 ? "It is" : "Each is"} ${where} under "Attribution check" below; correct the attribution before relying on it.`);
  }
  if (s.delivery_decision === "DELIVER_WITH_FLAGS" && flags.includes("numeral_mismatch")) {
    const nc = s.numeral_check || {};
    const n = nc.counts && Number.isFinite(nc.counts.mismatched)
      ? nc.counts.mismatched
      : (Array.isArray(nc.results) ? nc.results.filter((r) => r && r.status === "mismatch").length : 0);
    const where = Number.isFinite(nc.marks_written) && nc.marks_written > 0
      ? "marked [NUMBER MISMATCH] in the report and listed"
      : "listed";
    lines.push(`> The engine's decision lets this report ship with a flag: ${n} count${n === 1 ? "" : "s"} the report states about the design-benchmark cohort ${n === 1 ? "does" : "do"} not match the count computed from the cohort's own registry records. ${n === 1 ? "It is" : "Each is"} ${where} under "Number check" below, beside the computed count, which is the one to rely on.`);
  }
  if (s.as_of) lines.push(`As of: ${s.as_of}`);
  lines.push("");
  lines.push(`Citations re-resolved when this report was assembled${s.as_of ? ` (as of ${s.as_of})` : ""}: **${c.verified} VERIFIED · ${c.unresolved} UNRESOLVED · ${c.unchecked} UNCHECKED** of ${c.total} (verified ratio ${s.verified_ratio}).`);
  // T2-6: where the identifiers appear, when the engine recorded it.
  if (s.by_section && typeof s.by_section === "object") {
    lines.push("");
    lines.push(`By deliverable: ${sectionOrder(s.by_section).map((sec) => {
      const b = s.by_section[sec] || {};
      return `${sectionLabel(sec)} ${b.total || 0} (${b.verified || 0} VERIFIED · ${b.unresolved || 0} UNRESOLVED · ${b.unchecked || 0} UNCHECKED)`;
    }).join("; ")}. An identifier that appears in more than one deliverable is counted in each.`);
  }
  // Not after a crashed re-resolution pass: that report is not cleared for delivery (the line above),
  // so it must not also say it ships (Tier 1 review, 2026-11-14).
  if (s.delivery_decision === "DELIVER_WITH_FLAGS" && flags.includes("retraction_screen_incomplete") && s.reresolution_completed !== false) {
    lines.push("> The engine's decision lets this report ship with a flag: the retraction screen could not screen every cited DOI, PMID and PMCID. The ones it could not screen are listed below and in the citation-integrity ledger; no retraction was found among those it did screen.");
  }
  if (s.retraction_screen) {
    const rs = s.retraction_screen;
    const rd = (rs.retracted_dois || []).length;
    const rp = (rs.retracted_pmids || []).length;
    const rpmc = (rs.retracted_pmcids || []).length;
    const unscreened = Array.isArray(rs.unscreened_ids) ? rs.unscreened_ids : null;
    const incomplete = unscreened && Number.isFinite(rs.cited)
      ? `INCOMPLETE — ${unscreened.length} of ${rs.cited} cited DOIs, PMIDs and PMCIDs not screened`
      : "INCOMPLETE — not every cited identifier could be screened";
    lines.push(`Retraction screen: ${rs.checked ? "checked" : incomplete}; retracted DOIs: ${rd}; retracted PMIDs: ${rp}${rpmc > 0 ? `; retracted PMCIDs: ${rpmc}` : ""}.`);
    if (!rs.checked && unscreened && unscreened.length > 0) {
      lines.push(`Not screened: ${unscreened.join(", ")}.`);
    }
  }
  if (s.environment && s.environment.offline) lines.push("> NOTE: verification could not reach any registry this run (offline) — no identifier is reported VERIFIED.");
  if (s.attribution_check) {
    const ac = s.attribution_check;
    const k = ac.counts || {};
    lines.push("");
    lines.push("## Attribution check");
    lines.push("");
    if (!ac.checked) {
      lines.push(`Not completed this run${ac.error ? ` (${ac.error})` : ""}: no attribution is asserted either way.`);
    } else {
      lines.push(`Author and year written beside each cited DOI / PMID, compared with its registry record (Crossref / NCBI): `
        + `${k.checked || 0} identifiers checked · ${k.matched || 0} match · ${k.mismatched || 0} mismatch`
        + `${Number.isFinite(k.mismatched_works) && k.mismatched_works > 0 && k.mismatched_works !== k.mismatched ? ` (${k.mismatched_works} cited works)` : ""}`
        + ` · ${k.not_checked || 0} not checkable (no single author named beside the identifier, or no registry author list).`);
      if (Array.isArray(ac.mismatches) && ac.mismatches.length > 0) {
        lines.push("");
        lines.push("| Type | Identifier | Report says | Registry lists | Result |");
        lines.push("|---|---|---|---|---|");
        for (const m of ac.mismatches) {
          const said = m.written ? `${m.written.name || ""}${m.written.year ? `, ${m.written.year}` : ""}` : "";
          lines.push(`| ${m.type} | ${m.id} | ${said} | ${m.registry_label || ""} | ${m.kind === "year_mismatch" ? "year mismatch" : "author mismatch"} |`);
        }
      }
      lines.push("");
      lines.push("_A citation is checked only where the report names a single author (\"X et al.\", \"X & Y\") beside it; a name matches when it is anywhere on the record's author list. This checks who wrote the cited work and when, not what the report says about it._");
    }
  }
  if (s.numeral_check) {
    const nc = s.numeral_check;
    const k = nc.counts || {};
    lines.push("");
    lines.push("## Number check");
    lines.push("");
    if (!nc.checked) {
      lines.push(`Not completed this run${nc.error ? ` (${nc.error})` : ""}: no count in the report is asserted either way.`);
    } else {
      lines.push("Counts the report states about the design-benchmark cohort (\"N of M trials\", \"N/M\", \"N% of the trials\"), compared with the counts computed by code from the cohort's own registry records: "
        + `${k.statements || 0} found · ${k.consistent || 0} match · ${k.mismatched || 0} mismatch · ${k.unmatched || 0} not checkable.`);
      const rows = Array.isArray(nc.results) ? nc.results : [];
      if (rows.length > 0) {
        lines.push("");
        lines.push("| Report says | Counted | Registry count | Result |");
        lines.push("|---|---|---|---|");
        for (const r of rows) {
          const f = r.fact || {};
          const count = Number.isFinite(f.n) && Number.isFinite(f.m) ? `${f.n} of ${f.m}` : "";
          lines.push(`| ${cell(r.excerpt, 260)} | ${cell(f.label, 120)} | ${count} | ${r.status === "mismatch" ? "mismatch" : "match"} |`);
        }
      }
      const notChecked = Array.isArray(nc.not_checked) ? nc.not_checked : [];
      if (notChecked.length > 0) {
        lines.push("");
        lines.push(`Not checkable${nc.not_checked_omitted ? ` (the first ${notChecked.length} of ${notChecked.length + nc.not_checked_omitted})` : ""}:`);
        for (const r of notChecked) {
          lines.push(`- "${cell(r.excerpt, 260)}": ${NUMERAL_REASONS[r.reason] || cell(r.reason || "no reason recorded", 60)}.`);
        }
      }
      lines.push("");
      lines.push("_A count is checked only when it is about this cohort (a trial noun, and a denominator the cohort has) and names exactly one field the registry records count: a phase, status, sponsor class, design feature or primary endpoint. This checks the number, not the rest of the sentence._");
    }
  }
  lines.push("");
  // T2-6: a column naming the deliverables each identifier appears in, only when they were recorded.
  const sectioned = Boolean(s.by_section && typeof s.by_section === "object");
  lines.push(`| Type | Identifier | Status | HTTP | Resolved URL | Checked (UTC) |${sectioned ? " Appears in |" : ""}`);
  lines.push(`|---|---|---|---|---|---|${sectioned ? "---|" : ""}`);
  for (const cit of (m.citations || [])) {
    const appears = sectioned
      ? ` ${(Array.isArray(cit.sections) ? cit.sections : ["report"]).map(sectionLabel).join(", ")} |`
      : "";
    lines.push(`| ${cit.type} | ${cit.id} | ${cit.status} | ${cit.http_status == null ? "" : cit.http_status} | ${cit.resolved_url || ""} | ${cit.checked_at || ""} |${appears}`);
  }
  lines.push("");
  lines.push("_Each VERIFIED identifier resolved to an existing record in its issuing public registry at the time shown. Verification confirms the identifier RESOLVES — not the scientific correctness of the source. UNCHECKED = no definitive answer this run (reason recorded per identifier); never treated as verified._");
  return lines.join("\n");
}

// T2-6: the deliverables an identifier can appear in, in reading order; any other name sorts after them.
const SECTION_LABELS = { report: "report", "graveyard-memo": "graveyard memo", "design-benchmark": "design benchmark" };

function sectionLabel(sec) {
  return SECTION_LABELS[sec] || String(sec);
}

function sectionOrder(bySection) {
  const known = Object.keys(SECTION_LABELS);
  return Object.keys(bySection).sort((a, b) => {
    const ia = known.indexOf(a);
    const ib = known.indexOf(b);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? known.length : ia) - (ib === -1 ? known.length : ib);
    return a.localeCompare(b);
  });
}

module.exports = { buildReproducibilityManifest, renderManifestMarkdown, DECISION, sectionLabel, sectionOrder };
