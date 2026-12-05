# Prospective shadow-review preregistration

**Draft status:** `review_status: "draft_awaiting_meaning_review"`; `claims_allowed: false`.

**Study status:** Unfilled template; not a study approval or evidence of site participation. Complete with the participating site and obtain its written approval before screening or reviewing cases. The product's per-user remote-sharing toggle is a technical control and does not replace site authorization or the approved study protocol. Do not use this template to authorize plant access, connect a write path, or change operating procedures.

## Why coverage is predeclared

### Layer 1 · Everyday puzzle

**Puzzle:** A first check looked useful on day shift. Does that hold at night and on a second unit?

**`everyday_words`:** `shift` (part of the workday), `unit` (piece of equipment or process area), `case` (one reviewed event), `check` (one observation), `result` (what the review found).

**Plain answer:** Only if enough cases from each shift and equipment area pass the site's rules.

### Layer 2 · Familiar comparison

**Analogy:** A mechanic checks a repair on different cars and in different weather before relying on it elsewhere.

**`what_analogy_does_not_preserve`:** Industrial processes can have hazards, coupled controls, different equipment, and operating rules that a car repair cannot represent. A different shift is not automatically an independent unit.

**Transfer puzzle:** If the day shift and first unit meet the gate, can the result be called ready for another shift and unit?

- **Strong:** Keep the second unit untouched by tuning, predeclare coverage for each shift and unit, and require each stated gate to pass with separate denominators.
- **Partial:** Include another unit but pool its results with the first, or leave minimum shift coverage undefined.
- **Misconception:** Treat a pass on the first unit as proof that the second unit or every shift will pass.

### Layer 3 · `precise_terms`

- `Per-shift denominator`: all screened and enrolled cases attributed to that shift, including unavailable and unresolved cases under the registered rules.
- `Event shift`: the operating shift associated with the source event; record it on the screened/enrolled case.
- `Reviewer shift`: the shift or crew on duty when a reviewer completes an exposure; record it on each exposure row, not by inference from the source event.
- `Second-unit confirmation`: a distinct unit evaluated under the frozen protocol without tuning from its cases.
- `Usefulness criterion`: a site-approved, predeclared rule for independently adjudicated useful first checks.
- `No-misdirection criterion`: a site-approved bound and uncertainty rule for incorrect, unnecessary, or harmful investigative direction.
- `Evidence boundary`: only the shifts, units, case types, and conditions represented by the reported denominators.

### Why ladder

1. Why record event shift and reviewer shift separately? So source conditions are not confused with when the review happened.
2. Why report reviewer shifts separately? An aggregate can hide a weak or harmful subgroup of review sessions.
3. Why require a second unit? A first-unit result does not establish transfer to different equipment or process context.
4. Why freeze the second-unit method? Tuning on its cases would make the confirmation data part of development.
5. Why keep the claim within represented cases? The fundamental limit is `sample_support`: absent or sparse groups cannot support a general conclusion.

**`why_it_helps`:** Separate counts and frozen gates show where the evidence supports the decision and where the study still needs cases.

**`disproof_test`:** The protocol fails this design check if it cannot report screened and enrolled cases by unit and event shift, adjudicated and misdirected exposures by reviewer shift, or if the second unit informed tuning before its confirmation run.

**Evidence boundary:** This template defines questions to settle before a study. It does not establish that the method is useful on any shift, unit, or site.

### Evidence pins for this draft

| Source | SHA-256 | Inspection scope |
| --- | --- | --- |
| `vision/PLATFORM-NORTH-STAR.md` | `fb3243ea3366f4a6f0f89bc616fa5ba282103b42294eb704c343df4252f73894` | `complete_source_read` |
| `vision/ROADMAP.md` | `5c18b9c81b4c86ded6951c9c5d8b22fa58e5fd52fa844a492e397a4d0ccc4572` | `selected_sections_read` (Phase 2 data flow, Phase 4 and prospective repository preparation) |
| `vision/architecture/RELIABILITY-MEMORY-GOVERNANCE.md` | `5fdf076d5f5a380f0094608086ffd2ef6e503ce0e078dc3818624d5491651ae0` | `complete_source_read` |
| `vision/architecture/REMOTE-DATA-FLOW.md` | `2ecc8454162ffd4bcdbd2e57ce6e59401b8cfd876d79c5d30d39faa89892f19f` | `complete_source_read` |

These pins describe the local design basis. They are not approvals, observations, or study results. Recheck every hash if a source changes before this draft is reviewed.

## Study identity and authority

- Site / organization: `[site-approved name or pseudonym]`
- First validation unit and case source: `[site-approved scope]`
- Participating operating shifts and reviewer crews/date blocks: `[site-approved shift definitions and coverage plan]`
- Minimum screened / enrolled / adjudicated cases by event shift: `[site-approved counts and rationale; include unavailable and unresolved cases]`
- Minimum reviewer exposures by reviewer shift: `[site-approved counts and rationale; report arms and judgments separately]`
- Distinct second unit: `[site-approved unit, source, and confirmation period; keep its cases outside method tuning]`
- Minimum screened / enrolled / adjudicated cases on second unit: `[site-approved counts and rationale]`
- Study owner: `[name, role, contact]`
- Site approver(s): `[roles and approval record reference]`
- Independent reviewer lead: `[name or role]`
- Adjudicator: `[name or role; independent of exposure reviewers]`
- Study period and protocol version: `[dates]` / `[version]`
- Authorized data types and access method: `[read-only exports and limits]`
- Data controller, storage location, access list, retention end date, deletion method, and export rights: `[site-approved terms]`
- Incident reporting contact and escalation route: `[site-approved procedure]`

## Question and predeclared measures

- Study question: `[specific comparison of current practice with the assisted review]`
- Primary endpoint and unit: `[choose one; define start, stop, and analysis]`
- Minimum meaningful difference or decision threshold: `[site-approved value and rationale]`
- Misdirection acceptance criterion: `[predeclared maximum rate or non-inferiority margin versus current practice, uncertainty interval, and decision rule; do not interpret a non-significant test alone as evidence of no increase]`
- Sample size and rationale: `[target and method; include minimum enrollment]`
- Secondary endpoints: `[first-check usefulness, misdirection, unscorable, abstention, disposition, follow-up, other]`
- Analysis population: `[state exactly which screened/enrolled cases enter each measure]`
- Shift and unit analysis: `[case attribution rule; per-shift and per-unit denominators; when pooled results are allowed and which subgroup gates must still pass]`
- Event-shift and reviewer-shift analysis: `[case-origin and exposure-time attribution; separate screened/enrolled case counts from reviewer exposure counts]`
- First-unit advancement gate: `[site-approved usefulness and no-misdirection rules, uncertainty method, minimum shift coverage, and stop conditions]`
- Second-unit confirmation gate: `[same frozen protocol and thresholds as the first unit; confirm independent no-tuning boundary and whether every predeclared shift must meet its gate]`
- Paired-time rule: `[confirm that only pairs with two defensible adjudications are summarized; define how unresolved and missing cases are reported]`
- First-check timing scope: `[report paired active seconds from arm-specific evidence visibility to the submitted first check; the unaided check is independent of the recommendation, the assisted check is advice-exposed; do not label this total disposition time or engineering time saved]`
- Statistical summary and uncertainty reporting: `[method and any interval]`
- Stop, pause, or escalation criteria: `[site-approved criteria]`

The study must report screened, eligible, enrolled, withdrawn, abandoned, failed-import, no-exposure, unpaired, unresolved, and missing-follow-up cases. Specify each denominator before collection. Do not treat missing or non-comparable follow-up as a favorable outcome.

## Eligibility and assignment

- Inclusion criteria: `[case-level rules; asset and time bounds; minimum evidence]`
- Exclusion criteria: `[case-level rules and who decides]`
- Handling of uncertain eligibility: `[retain as screened; do not enroll or expose until resolved under a predeclared rule]`
- Shift/unit identity: `[site-approved attribution or pseudonym; keep unknown shift or unit visible as unresolved rather than silently pooling it]`
- Reviewer shift/crew: `[record for each exposure; use an explicit unknown value when unavailable; do not infer from the case event shift]`
- Second-unit separation: `[how its cases and linked follow-ups remain out of development, pilot tuning, and threshold selection]`
- Assignment method and counterbalancing: `[how cases and reviewers are assigned to unaided/assisted arms and order]`
- Enrollment timestamp: `[record when eligibility is resolved and the case is enrolled; no exposure may begin before this time]`
- Withdrawal timestamp: `[record the effective end of exposure eligibility; a withdrawn case must not have a submission after this time]`
- Repeat exposure prevention: `[how the same reviewer is prevented from seeing the same case twice]`
- Blinding: `[what reviewers, adjudicator, and analyst can see, and when]`
- Reviewer-visible source evidence: `[exact original CSV, registered SHA-256, recorded sample bounds, signal mapping, and display; confirm the site permits this file to be viewed locally and that source bytes are not transmitted or included in the reviewer session download]`
- First-check capture point: `[unaided check is recorded before recommendation reveal; assisted reviewer sees the recommendation before the timer starts and records an advice-exposed check; never describe both as independent]`
- Import failures and withdrawals: `[recording and reason rules; no silent denominator removal]`
- Withdrawal data use: `[specify whether withdrawn exposure data are excluded or may be included under the approved protocol; define source deletion, derived-data retention, and the minimal denominator record. The scorer's include_per_protocol code is a data-preparer declaration, not proof of site authorization.]`

## Measures and adjudication

- Timing start event: `[unaided: baseline and case bounds visible; assisted: baseline, case bounds, and recommendation visible before timer start]`
- Timing stop event: `[submitted first check or explicit abstention]`
- Active-time pause rule: `[breaks/discussion excluded; how pauses are recorded]`
- Judgment rubric: `useful`, `unnecessary`, `unsupported`, `misdirected`, `appropriate abstention`, or `unresolved`, with a separate site-approved definition for `misdirected` and the case-specific evidence key: `[define examples and grading rule]`
- Misdirection definition: `[site-approved definition, including unsafe, irrelevant, or unnecessary investigation]`
- Evidence reference recorded for every judgment: `[source, version, and case linkage; include a sha256:<full 64-character hash> token matching a source registered in the same Plant Case bundle]`
- Shift and unit reporting: `[report screened, eligible, enrolled, exposed, adjudicated, useful, misdirected, abstained, unavailable, and unresolved counts separately for every predeclared group]`
- Disagreements and missing adjudication: `[how they remain visible and are summarized]`
- Dispute ledger codes: `none`, `reviewer_disagreement`, `adjudicator_disagreement`, `other`, or `unknown`; link a dispute reference when available and never convert `unknown` to `none`.

The exposure ledger must include timezone-aware `started_at` and `submitted_at`, `elapsed_seconds`, `active_seconds`, and a 64-character `exposure_basis_sha256`. Single-review `/pilot` rows use the Plant Case v2 basis, which binds the case ID, baseline source and exact sample scope, PV/SP/controller-output signal mapping, advice and competing hypotheses, freeze time, and captured unaided independent check. The scorer recomputes that value from the Plant Case bundle. Paired `/study` rows use `paired_session_v1`, binding the arm-specific first check, advice visibility, timing, assignment and blinded case; the assisted check is advice-exposed, not independent of the tool. Previously exported Plant Case v1 rows remain recognizable for audit continuity, but v1 did not bind the stored controller-output mapping (`request`) because its original vector read a different property; the report counts basis versions separately, and only v2 establishes that mapping link. Neither basis authenticates who reviewed the case or proves that the recommendation was viewed. Elapsed seconds must agree with the timestamps within two seconds; active seconds must be positive and no greater than elapsed seconds. The adjudicator must not be an exposure reviewer and must use the same blinded adjudicator across a case's paired arms.

## Actions, safety, and follow-up

- Shadow boundary: `[confirm no control writes, tuning deployment, work-order dispatch, or autonomous action]`
- Reviewer authority and operating procedure: `[site-approved statement]`
- Adverse-event definition and severity categories: `[site-approved]`
- Immediate escalation and review owner: `[site-approved contact and timeline]`
- Follow-up window and event linkage: `[predeclared interval and case identifiers]`
- Comparability rules: `[regime, load, grade, sample coverage, measurement quality, thresholds]`
- Concurrent changes to record: `[operating changes, maintenance, controller changes, external disturbances]`
- Inconclusive/non-comparable dispositions: `[how measurements remain reported without an improvement claim]`

## Data governance and release

- Source files retained at site or transferred: `[exact handling]`
- Analysis endpoint and owner: `[browser-local or exact site-approved API host/environment, operational owner, region, and access boundary]`
- In-product remote-sharing control: `[which role may enable it, how consent is scoped to the API origin, how it is revoked, and confirmation that the control does not substitute for written site approval]`
- Fields sent for each workspace: `[selected signal arrays, tariff values, identifiers, parameters, or other parsed inputs; distinguish these from source files and filenames]`
- Non-diagnosis demo traffic: `[review catalog, sandbox, fleet-demo, and simulator WebSocket routes using vision/architecture/REMOTE-DATA-FLOW.md; confirm the payloads remain synthetic-only, remote HTTPS and a separate per-origin demo opt-in are enforced, and whether to disable unused routes for the site build]`
- API processing controls: `[authentication, transport protection, request logging, observability, retention, deletion, and subcontractor access]`
- Offline fallback behavior: `[where computation runs, what stays in browser storage, and whether/when any retry can send data]`
- Identifiers, de-identification, and re-identification key owner: `[site-approved policy]`
- Permitted analysis, reuse, cross-case comparison, and publication: `[explicit scope; default to no secondary reuse]`
- Retention and deletion dates: `[dates and responsible owner]`
- Review of exported case bundles and CSVs for sensitive information: `[process and reviewer]`
- Incident disclosures to the site: `[format, timing, recipient]`
- Final report recipients and publication approval: `[site-approved terms]`

## Approval and freeze record

- Site approval record / date: `[reference]`
- Protocol version and SHA-256 after approval: `[fill after freeze]`
- Eligibility manifest freeze and hash: `[fill before first exposure]`
- Analysis code/version, dependency closure, and hashes: `[fill from the approved freeze record before scoring]`
- Deviations log location and owner: `[required; preserve all deviations]`
- Approval to begin screening: `[explicit site decision and date]`

Any changes after screening begins must be dated, justified, approved under the site's process, and reported as deviations. Freeze the eligibility manifest, analysis rules, and acceptance thresholds before exposing reviewers to assisted recommendations. Keep replay, retrospective relevance, prospective usefulness, and safety validation as separate evidence categories.

## Completion checks

- [ ] Site has approved study scope, read-only boundary, data rights, retention, and escalation route.
- [ ] Eligibility, sample size, assignment, primary measure, meaningful threshold, and analysis are frozen.
- [ ] The misdirection margin, uncertainty method, safety stop criteria, and decision rule are frozen before enrollment.
- [ ] Minimum case coverage per shift and unit is predeclared; shift and unit subgroup denominators and reporting rules are frozen.
- [ ] Event shift is recorded on each enrolled case and reviewer shift is recorded on each exposure; their denominators are reported separately.
- [ ] The distinct second unit is selected before confirmation, excluded from tuning, and must pass the same preregistered usefulness and no-misdirection criteria.
- [ ] The site has approved the actual API destination and parsed payload fields for each workspace, including request logging and offline behavior.
- [ ] Non-diagnosis catalog and simulator routes have been reviewed separately from diagnosis sharing; site-derived inputs are excluded, remote calls require HTTPS and separate per-origin opt-in, and unused demo routes are disabled or covered by the approved deployment scope.
- [ ] Reviewers and adjudicator are assigned; blinding and pre-reveal capture are rehearsed on non-study examples.
- [ ] Full screened/enrolled ledger and exposure templates are generated from the current scorer.
- [ ] Follow-up comparability and adverse-event review are assigned to named roles.
- [ ] Deviations, withdrawals, failed imports, unresolved cases, and missing follow-ups have explicit disposition rules, including whether previously collected withdrawal data may be analyzed.
- [ ] No field-benefit or safety claim will be made from the study unless the predeclared site criteria are met and independently reviewed.
