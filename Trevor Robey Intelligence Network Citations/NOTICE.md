# NOTICE — Trevor Robey Inc Agents

This file documents the upstream code, runtimes, tools, and data sources that
trevor-robey-inc-agents depends on, and clarifies the boundaries of authorship.

trevor-robey-inc-agents is authored by Trevor Robey. The components listed below
are not authored by Trevor Robey; they are dependencies and prior art that this
project consumes under their respective licenses.

## Provider entity

The legal entity providing trevor-robey-inc-agents commercial deliverables is
**Trevor Robey Intelligence Network Citations LLC**, a California limited
liability company (filed at the California Secretary of State 2026-05-06;
**CA SOS Entity No. B20260217250**, approved 2026-06-18). The entity
operates under the brand wordmark **"Trevor Robey, INC."** where
**INC = Intelligence Network Citations** (a backronym, not a corporate
suffix). Customer-facing materials pair the wordmark with this disclosure to
satisfy Cal. Bus. & Prof. Code §17910.5(a) and the legal name complies with
Cal. Corp. Code §17701.08(e). The repository name `trevor-robey-inc-agents`
is the product/code-stack slug under that legal entity.

## The engine: TRINC

**TRINC** is the engine behind trevor-robey-inc-agents, written by Trevor
Robey and owned by Trevor Robey Intelligence Network Citations LLC. Reports are
written by hosted Claude models under its citation gates.

**Provenance.** Until 2026-12-02 the engine was called OpenClaw and credited
"Powered by OpenClaw". Its early design borrowed a few conventions from the
open-source OpenClaw project (MIT licence; github.com/openclaw/openclaw, the
assistant distributed at `openclaw.ai`): a single local gateway, a JSON runtime
config file and per-role identity files. The engine contains no OpenClaw code,
package or licence text, and is not affiliated with or endorsed by the OpenClaw
project. On 2026-12-10, by the operator's decision of 2026-12-02, every
OpenClaw name in the engine was relabelled TRINC, and the dormant local
gateway modelled on OpenClaw's was removed.

## Major code dependencies

**ToolUniverse** — Apache-2.0 — Harvard MIMS / Zitnik Lab. Vendored under
`vendor/tooluniverse/` as a git submodule. Powers biomedical tool discovery
and execution for all six prebuilt research workflow templates. Cite:

> Gao, S., Zhou, X., Zhao, X., Chen, B., Chen, Z., Doerr, S., Geiger, J.,
> Greenberg, B., Hu, J., et al. "ToolUniverse: A Universal Toolkit for
> Heterogeneous Scientific Tools." arXiv:2509.23426. 2025.

**Node.js** — MIT — Required runtime, version 22.13.1, enforced via
`engines`, `devEngines`, and `.npmrc engine-strict=true`.

**npm packages** — Various permissive licenses (MIT, Apache-2.0, BSD).
Tracked in `package-lock.json`.

**Python (uv-managed)** — PSF License (Python core). Used only as the host
runtime for the vendored ToolUniverse subprocess; no first-party Python code
is shipped by this project.

## Biomedical data sources

The system reaches the following databases through ToolUniverse and the
project's own connectors. A row marked "not queried by any current template" is
reachable but unused today. Data licenses, redistribution rules, and citation
requirements vary by source. Buyers must comply with each upstream source's
terms when using outputs derived from these databases.

| Source | Authority | Used by |
| --- | --- | --- |
| PubMed | U.S. National Library of Medicine (NLM) | ToolUniverse, `pubmed-retraction`, `citation-reresolver` |
| ClinicalTrials.gov | U.S. National Institutes of Health (NIH) / NLM | ToolUniverse, `ctgov-supplemental`, `citation-reresolver` |
| ChEMBL | European Bioinformatics Institute (EBI / EMBL) | ChEMBL ids inside Open Targets records (`open-targets-graphql`); `citation-reresolver` (identifier check only) |
| OpenTargets | OpenTargets consortium | `open-targets-graphql`, ToolUniverse |
| DrugBank | DrugBank, University of Alberta (where applicable; commercial license required for redistribution) | ToolUniverse (not queried by any current template; DrugBank content is excluded from deliverables) |
| NPI Registry | U.S. Centers for Medicare & Medicaid Services (CMS) | ToolUniverse (not queried by any current template) |
| ICD-10 | World Health Organization (WHO) | ToolUniverse (not queried by any current template) |
| HuggingFace Hub | HuggingFace, Inc. | ToolUniverse (not queried by any current template) |

## What is NOT in this project's stack

The following components were named in early planning documents but are not
shipped, downloaded, run, or relied on by trevor-robey-inc-agents:

- Qwen2.5-7B-Instruct — not downloaded; not bundled.
- OpenBioLLM-Llama3-8B — not downloaded; not bundled.
- OpenClaw (the `openclaw` macOS cask, the `openclaw-cli` Homebrew formula and
  any OpenClaw package): not installed, not bundled, not run.

No model weights are shipped to buyers. Reports are written by hosted Claude models. The only
models the system runs locally are retrieval models that search its own past research: the
research-memory index's open text-embedding model (nomic-embed-text-v1) and the local note-search
app's retrieval model. They write no report text, and what they find is used as context only,
never as a citation; a deliverable reports at most how many past items they matched.

## Trademarks

OpenClaw is named above solely for provenance and is not used as a trademark
of trevor-robey-inc-agents. Other product, organization, and source
names referenced above are trademarks or service marks of their respective
owners. Their use in this NOTICE indicates dependency, not endorsement.

## Disclaimer

trevor-robey-inc-agents produces research artifacts. Outputs are not validated
for clinical decision support, pharmaceutical prescribing, regulatory
submission, or any professional medical use. Buyers using these artifacts in
regulated workflows are responsible for independent verification, validation,
and compliance with all applicable laws, regulations, and licensing terms of
the upstream data sources listed above.

This project does not host, transmit, or process Protected Health Information
(PHI). All data sources queried are public biomedical databases.

External publication, marketplace submission, customer delivery, and
authentication actions remain manual-only by architectural design; the system
does not act autonomously on external systems.
