# North star for the Control OS

**The Control OS is an evidence-to-action operating system for industrial control engineering.** It turns a process symptom into an accountable engineering decision, carries that decision across shifts, and checks what happened after the team acted. It works around the plant's existing control systems and preserves the authority of the people responsible for the process.

The destination is not another loop score or a collection of separate diagnostic screens. It is one trustworthy case journey that can answer, with evidence:

1. **What changed?** Show the bounded historian window, asset and loop identity, tag meanings, units, time alignment, operating context, source fingerprint, and missing or malformed data.
2. **What could explain it?** Present competing explanations and the observations that support or contradict each one. Keep multiple loops, upstream events, common causes, actuator feedback, and regime changes in context. Abstain when the evidence cannot distinguish them.
3. **What would resolve the uncertainty?** Offer the next observation or investigation that could falsify an explanation. Make the requested data, expected result, and limits visible so the engineer can judge whether the check is useful.
4. **What options fit the constraints?** Compare possible next steps with safety limits, operating constraints, reserve requirements, and economic trade-offs. Keep proposed calculations separate from plant commands.
5. **What did the team decide and do?** Preserve the engineer's independent first check, the tool's proposal, the team's actual decision, responsible owner, rationale, observations, and timestamps as distinct records.
6. **Did the process improve?** Compare a bounded follow-up under declared comparability rules. Report measured change even when the comparison is inconclusive; never credit the tool for a change it cannot attribute.

The durable product is a case that remains useful after the screen closes: a portable, integrity-checked record of the evidence, reasoning, uncertainty, human decision, action, and follow-up. The case is the common thread across Loop Doctor, cross-loop analysis, Drift Guardian, Safety Shield, Economic Twin, and the shift handoff. Those workspaces should contribute to the case when relevant, not create competing versions of the truth.

## Product laws

- **Evidence before explanation.** Every conclusion points to the input window, provenance, model or rule version, and assumptions it used. Label the evidence class of a modelled result separately from the class of its inputs, preserve the basis for an input-class declaration, and never infer that class from a filename alone; derived evidence never replaces the source.
- **Data sharing is explicit and scoped.** Show the configured API origin and a summary of diagnosis request fields. Keep non-local diagnosis disabled until the user opts in for that origin. Record in the Plant Case whether the API was local or remote and whether a request was attempted, without embedding the hostname. This user-level control does not replace site authorization for operating data.
- **Uncertainty stays visible.** Missing signals, bad imports, low excitation, disagreement, abstention, and unfinished follow-up stay in the case denominator. The product may say “unknown” or “not comparable.”
- **A proposal is not authority.** The platform is read-only decision support. It does not tune controllers, write setpoints, dispatch work, or actuate equipment. Plant personnel decide whether to investigate, defer, or act.
- **Constraints shape advice.** Layer B may compare options; Layer C exposes safety and operating limits that bound them. Requested output, selected command, and measured travel remain distinct quantities.
- **An outcome requires a fair comparison.** Source identity, windows, process regime, measurement coverage, and declared thresholds determine whether a follow-up is comparable. A failed comparison cannot become an “improved” verdict.
- **Learning is earned, not inferred.** Public replay, simulation, and historical cases test software and bounded relevance. Claims about usefulness, time saved, field efficacy, or safety require prospectively collected, independently reviewed site evidence.

## End-to-end platform shape

The case is the cross-cutting evidence plane for the three responsibilities already defined below. Layer A diagnoses and identifies the next useful observation. Layer B helps the team compare and record choices. Layer C makes constraints explicit and prevents unsafe or infeasible options from being presented as deployable. The case timeline binds those responsibilities to the same sources, versions, decisions, and outcomes without collapsing their roles.

### How the four product blueprints fit

This north star is the authority for product scope. The four product blueprints describe research capabilities that may contribute to a Plant Case; they are not four separate systems of record or authorization for autonomous operation. Every result must retain its evidence class, source window, assumptions, and version in the same case timeline.

| Blueprint | Role in the end-to-end case | Scope interpretation |
| --- | --- | --- |
| [Loop Doctor](north-star-products/01-loop-doctor-copilot.md) | Establish the bounded evidence, compare explanations, and capture the independent first check. | Read-only case entry and review. |
| [Constraint-Edge Safety Shield](north-star-products/02-constraint-edge-autopilot.md) | Make safety and operating limits visible when comparing options. | No runtime barrier that interposes on a live controller; no claim that simulated limits certify a plant. |
| [Hybrid Economic Twin](north-star-products/03-economic-dispatch-twin.md) | Compare candidate operating choices and expose assumptions, reserves, and trade-offs. | Advisory calculations only; it does not replace setpoints, dispatch a command, or establish savings. |
| [Sparse-Metrology Drift Guardian](north-star-products/04-fab-batch-drift-guardian.md) | Surface regime changes, missing support, and follow-up comparability limits. | No automatic clamp, recipe change, or model adaptation in the operating process. |

The numeric outcomes in these blueprints are lab or research examples, not product guarantees or field results. Treat any kernel that proposes a command as a calculator for a human-reviewed option; keep requested output, selected command, and measured travel separate. Autonomous control, tuning deployment, work-order dispatch, and direct actuation are outside this platform's boundary.

**Blueprint source pins** (local repo files; `inspection_scope: selected_sections_read`, covering each file's one-line direction, core capabilities, and stated metrics):

- `vision/north-star-products/01-loop-doctor-copilot.md` — `source_sha256: 21e3949cffe9e49c8d20df11293539acbd76c3d885aac7cea0496bb4ba8cf439`
- `vision/north-star-products/02-constraint-edge-autopilot.md` — `source_sha256: b3bbaf4a9e30f762b2143e1a575d6073b1b7eecf9d39c4b1a03a569997b0e38f`
- `vision/north-star-products/03-economic-dispatch-twin.md` — `source_sha256: 9b5bc1247a3c121d72cf927cd8de59360c3434439c3499e861322f49a36d75d1`
- `vision/north-star-products/04-fab-batch-drift-guardian.md` — `source_sha256: 1741a07782a26b11a29c51ad19ff03da8e53b6ac0ff047df9a12299936eff1bd`

The platform should mature in deliberate steps:

| Stage | Platform capability | Evidence required to advance |
| --- | --- | --- |
| Local-first research tool | Import bounded offline exports; inspect evidence and competing explanations; preserve the case and handoff locally; run verified kernels offline. | Integrity, parity, failure, and browser-lifecycle checks on frozen synthetic and public inputs. |
| Read-only site shadow | Use site-authorized historian exports and real operating context without connecting a control write path. Capture independent checks before revealing proposals and follow every enrolled case. | Partner-approved eligibility, sample size, comparison method, adjudication, adverse-event rules, and complete denominators. |
| Validated engineering workflow | Fit the site's reliability review; support traceable handoff, ownership, follow-up, and learning across units using approved read-only integrations. | Independent evidence that the workflow improves defensible dispositions without increasing misdirected or unsafe actions; site consent and governance. |
| Governed reliability memory | Find recurring evidence patterns across cases, units, and shifts while preserving source lineage, uncertainty, site boundaries, and human review. | Demonstrated data rights, privacy and retention rules, calibrated case labels, and validation on held-out sites and operating regimes. See the [reliability-memory governance requirements](architecture/RELIABILITY-MEMORY-GOVERNANCE.md); this is future scope, not current capability. |

Each step adds evidence and workflow fit before integration authority. Autonomous control or write access is outside this vision's operating boundary; any future proposal would require a separate safety case, authorization, and design review.

## What success means

The central outcome is **time to a defensible next decision, without an increase in incorrect or unnecessary interventions**. Measure it against each site's current practice, with thresholds and sample sizes agreed before collection. Also track first-check usefulness and misdirection, abstentions and unresolved cases, follow-up comparability, repeat symptoms, missing outcomes, and voluntary reuse. Report all enrolled cases and withdrawals. Do not use an assumed 30% time reduction as a result or universal hurdle; negotiate a meaningful threshold with participating sites.

The current repository is a local-first research platform with browser workspaces, a portable Plant Case Bundle, backend and offline diagnosis paths, public historical replays, and deterministic labs. Parsed diagnosis inputs can use a local API by default; sharing them with a non-local API requires explicit user consent scoped to that configured host. Those workflows establish software behavior and bounded historical evidence. They do **not** establish a production-certified product, prospective plant benefit, safety certification, or willingness to pay. The [roadmap](ROADMAP.md) records the work that can be completed in this repository and the partner-dependent evidence needed beyond it.

## First user and decision

Start in the weekly reliability review of a continuous-process unit. The controls engineer brings the trends, the operator knows the operating intent, and maintenance knows what happened at the valve. They need to decide whether to inspect an actuator, investigate an upstream disturbance, examine controller configuration, or collect another observation. A plausible explanation can still send the wrong person to work.

Existing products already offer loop-health scoring, tuning suggestions and valve diagnostics. The commercial hypothesis is that teams will value a portable case linking the particular evidence, a competing explanation, the action owner and a comparable follow-up. Validate this against the site's current tools and its experienced staff. The practitioner survey identifies corrective action and prioritization as concerns; it predates current commercial offerings. [Practitioner survey](https://doi.org/10.1016/j.jprocont.2015.11.002) · [PlantESP guide](https://help.controlstation.com/s/article/PlantESP-User-Guide) · [Emerson's expert review workflow](https://www.emerson.com/is/content/emerson/en/systems-and-software/deltav-distributed-control-system-dcs/product-data-sheets/documents/deltav-loop-service.pdf)

## Three responsibilities in one case

| Responsibility | What the team receives |
| --- | --- |
| A — Diagnose | A bounded operating window, signal provenance, competing explanations, missing observations and a check that could disprove each explanation. |
| B — Choose | A proposed next action, the team's actual decision, an owner and an outcome criterion agreed before reviewing the follow-up. |
| C — Respect constraints | An explicit distinction between controller request, selected command and measured travel. Plant personnel retain authority to investigate, change or defer. |

The first workflow accepts offline exports. It has no plant connection. Follow-up measures observed changes under comparable conditions. A different grade, materially different load, sparse AUTO coverage or absent quality data can leave the question open. An operator's correction belongs alongside the quantitative evidence.

## What must be earned

Measure time to a defensible disposition, incorrect interventions, repeat incidents and voluntary reuse. The 16 deterministic labs explain failure mechanisms and test implementation behavior. Field effectiveness and willingness to pay require evidence from site partners. The safety, economic and drift workspaces join the same case lifecycle when a case has evidence and a decision that needs them.

Start with the [pilot roadmap](ROADMAP.md), the [partner pathways](PARTNER-PATHWAYS.md) for earning prospective site evidence, and the [Loop Doctor workflow](north-star-products/01-loop-doctor-copilot.md). The [archived system design](architecture/SYSTEM-DESIGN-CONTROL-OS.md), [archived studio design](architecture/FRONTEND-CONTROL-ROOM-SPEC.md), and [archived implementation handoff](architecture/CODEX-HANDOFF-SPEC.md) preserve earlier research ideas. They do not supersede this read-only product scope or authorize plant integration.

## Product direction: a case that survives the shift

The Control OS is a read-only, case-driven decision record for recurring industrial control problems. Its durable unit is the **Plant Case Bundle**: a portable, versioned JSON record plus a readable shift handoff. The bundle links this work on one timeline:

1. **Establish the case (Layer A).** Import bounded historian evidence, preserve signal mappings and source fingerprints, record operating context, and show competing explanations, missing support and falsifiable checks. Allow an unresolved disposition.
2. **Compare the unit (Layer A).** Add cross-loop evidence with asset and time bounds. Preserve upstream lead, common-cause timing and bidirectional coupling as competing interpretations, including abstentions and support limits.
3. **Check comparability (Layer A).** Compare baseline and follow-up regimes. Drift, low excitation, missing quality, changed grade or load, or sparse AUTO coverage gates a positive outcome to *Inconclusive*. A passing check means only that the comparison met declared criteria.
4. **Record the team's choice (Layer B).** Preserve proposed and actual actions separately, with owner, timestamp, target, rationale and operator or maintenance observations. A proposal is never an instruction to deploy.
5. **Review constraints and trade-offs (Layers B/C).** Attach safety-envelope and reserve/economic analyses with assumptions, model version, input evidence and result. Keep nominal request, selected command and measured travel distinct. Label simulation results as simulations.
6. **Close or carry forward.** Append comparable follow-up, inconclusive follow-up, disagreement, or an open status. Hash source references and bundle contents; export JSON and a readable handoff with provenance and uncertainty intact.

### Authority and evidence rules

- The platform reads offline exports and produces decision support. No plant write path, tuning deployment, work order dispatch or autonomous actuation is in scope.
- A drift audit with `comparable: false` must prevent an **Improved** follow-up verdict. The case may retain the observed metric change, but its conclusion stays inconclusive until the gate passes.
- Missing data, abstentions, contradictory observations, failed imports and cases without follow-up remain visible in denominators.
- Public benchmarks and deterministic labs test software behavior and bounded historical replay. They do not establish prospective plant benefit, field efficacy, time saved, safety certification or willingness to pay.
- MML packets remain draft review material (`claims_allowed: false`) until human meaning review. Product prose must not convert their examples into validated claims.

### Product measures

Measure the complete lifecycle: (a) enrolled cases with preserved source provenance and bounded windows; (b) cases with an independent first check before advice reveal in shadow trials; (c) import failures, abstentions, disputes and missing follow-ups in the full denominator; (d) adjudicated useful, misdirected and unscorable first checks; (e) apparent improvements gated by comparability; (f) time to defensible disposition from a site time log; (g) repeat symptoms and outcomes in predeclared comparable windows; and (h) voluntary reuse by the same site. Agree thresholds and sample size with participating sites before prospective measurement. Never infer field value from synthetic examples or historical replay alone.

## Engineering direction and sequence

1. **Case contract:** define a versioned Plant Case Bundle, provenance references, append-only events, schema validation and readable export. Add import/export round-trip and tamper-detection checks.
2. **Case workflow:** connect historian review, cross-loop attribution, drift comparability, safety audits and economic reserve plans through explicit case IDs and linked evidence. Preserve `/pilot` as the isolated single-review workflow; use a separate paired-study envelope and `/study` route for blinded reviewer capture.
3. **Kernel parity:** route supported workbenches through a shared request adapter. Use FastAPI when reachable and fall back to verified TypeScript kernels when offline. Contract tests compare normalized Python and TypeScript outputs on fixed inputs, including boundaries and abstentions.
4. **Reproducible readiness:** verify the full case and study journeys in production browser builds; retain frozen public evidence, case-level adjudication, negative controls and stated limits. Keep rollout read-only.
5. **Prospective validation:** obtain site approval, freeze a site-specific protocol, and meet usefulness, no-misdirection, outcome, denominator, shift and second-unit gates before making operational claims.

The current implementation includes the v1 portable bundle, explicit cross-workspace events, backend/offline diagnosis adapters, bounded input/response contracts, origin-scoped data-sharing controls, and browser journeys for linked analyses, import/export, refresh, API rejection, comparability holds and follow-up. A separate v2 paired-study envelope supports reviewer-specific assignments, isolated `/study` capture, merge, exposure-ledger generation, adjudication, and portable study-package verification without changing Plant Case v1. The refreshed production browser path covers offline and FastAPI workspaces, the Plant Case lifecycle, `/pilot`, and `/study` through source-byte checks and package verification. Public replay and simulation checks remain retrospective or synthetic, and the repository contains no partner-approved prospective cohort. These checks verify software behavior; they do not establish diagnosis accuracy, reviewer identity or conduct, site approval, field usefulness, safety, or savings. Request and response contract coverage is representative, not exhaustive. Continue through the [roadmap](ROADMAP.md) and [partner pathways](PARTNER-PATHWAYS.md), promoting site-facing claims only after independent, partner-owned evidence meets the frozen gates. See the [architecture notes](architecture/SYSTEM-DESIGN-CONTROL-OS.md).
