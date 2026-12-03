# Roadmap from historian export to verified action

## Current pilot decision

### Platform acceptance criteria

| Brief milestone | Acceptance check | Evidence |
| --- | --- | --- |
| Control kernel and lab adapter | Run all 16 default and custom lab requests. Compare default metrics to the published labs, check time-series alignment and the ten named numerical invariants. Verify that Layer B's request and Layer C's selected command, clamp and barrier-intervention indicators remain distinct. | Backend kernel, runtime and API tests under `platform/backend/tests`; `python labs/run_all_labs.py`. |
| REST and streaming | Exercise health, catalog, sandbox, RGA, LPM and excitation routes. Inject generator trip, delay shift and wet clean over the simulation WebSocket. Verify the mode, constraint and response. | API contracts, runtime tests and live studio browser checks. |
| Operator studio | Open overview, Loop Doctor, Safety Shield, Economic Twin, Drift Guardian and findings. Inspect each workspace, its counterfactual chart and the why-ladder. Inspect a classified loop in the 120-loop simulated fleet. Exercise the same triage view from the offline snapshot. | `platform/frontend/tests/studio_browser.py`, `shadow_review_browser.py`, snapshot/API parity test. |
| Packaging and reproducibility | Type-check and build the static export. Validate each of the 16 unmodified MML packets. Run the public historian replay and compare hashes, failures and recommendations. | Platform Make targets, Compose specification, frozen scorecards and startup commands in the root README. |
| Shift handoff | Open a historian case, record independent judgment before reveal, append a disposition and comparable or inconclusive follow-up. Download a readable handoff with source bounds, signal coverage, competing explanations, owner, target and outstanding or observed outcome. | Shadow browser test covers both follow-up dispositions and the exported text and JSON. |

The metals-sector holdout adds five recordings and ten whole-file/prefix checks. Three recordings share the LC717 tag. Two contributor notes identify an external disturbance; both elicited a generic mode-history question. Two temper-mill recordings required window selection and then prompted verification of constant actuator output. Their cause and actual first check are unreported. These results retain the shadow-only decision. [Metals scorecard](../platform/frontend/tests/benchmarks/metals-scorecard.csv) · [Freeze protocol](../platform/frontend/tests/benchmarks/metals-protocol.txt)

Proceed to a read-only shadow evaluation. Keep operator-facing decision support in evaluation until independent site cases establish its value. The matched replay at `918c8d3` supports three specific first checks: B005 for upstream events, B006 for setpoint settling, and BAS5 for missing actuator feedback. Four of 46 SACAC files still lack a usable single-loop import. CHEM4–6 received the same generic mode question on both releases. PAP11–13 lack a recorded disposition that could verify the changed checks. BAS2 warrants review for unnecessary investigation. [Case-level replay](../platform/frontend/tests/benchmarks/event-window-scorecard.csv) · [Blind-test protocol and frozen hashes](../platform/frontend/tests/benchmarks/event-window-protocol.txt)

For each authorized shadow case, select **Shadow evaluation** before opening the case. Give the reviewer the original historian trend and event bounds. The browser freezes the tool's advice with the baseline and hides both the explanation and recommendation. The reviewer records their identity and first check before reveal. Record the actual disposition, owner, finding and predeclared target, then attach the follow-up and concurrent changes. Download the case after review. Browser-local records support prospective comparison and rely on reviewer procedure for independence.

At the site review, count every enrolled case, including imports that failed, checks awaiting follow-up, abstentions and decisions to monitor. Have an engineer adjudicate whether each first check helped, wasted effort or remains unscorable against the actual disposition. Record elapsed engineering time using the site's time log. Report comparable outcome windows separately from inconclusive windows. A field-benefit decision requires these linked records and a comparison to current practice.

Cases whose action predates the independent review are historical replays. Use them to evaluate the relevance of the first check. Reserve prospective field-benefit estimates for authorized cases with an independently recorded decision, a later action and comparable follow-up.

To reproduce the workflow check, build the production export from `platform/frontend` with `npm run build`, then run `python tests/shadow_review_browser.py` with Python Playwright and Chromium installed. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to use a local Chromium-based browser. The test opens the bundled example, reloads the sealed case, records the engineer's first check, reveals the recommendation, records an action and checks the exported case against both mismatched and comparable follow-ups. Its example outcome tests software behavior.

### Public evidence for the first evaluation

From `platform/frontend`, run `python tests/replay_public_cases.py` with Python 3.10+, SciPy and a Node runtime supporting `--experimental-strip-types`. It downloads and hashes the published source files, creates anonymous inputs in a temporary directory, runs the production importer and first-check rules, and compares every whole-record and prefix result with the committed scorecard. A repeat run checks reproducibility; the original freeze establishes blindness.

The public evaluation can proceed with historian archives and published intervention records. Keep the published outcomes alongside the blind predictions, with separate case identifiers until the source establishes a match. A paper's figures or summary statistics support historical context. Replaying a diagnosis requires the corresponding pre-action channels.

| Public case | Intervention and observed result | What Loop Doctor can score |
| --- | --- | --- |
| ADCONIP 2014, distillation feed flow, Loop 1 | The team retuned while valve maintenance was deferred. Reported settling time fell from 240 to 2.25 minutes. | Historical action and outcome. The inspected section supplies plots and KPIs. An independent first check and paired raw exports are missing. |
| Same study, reflux flow, Loop 2 | After retuning, reported settling time fell from 39.25 to 3.5 minutes. | Same evidence boundary. Both loops belong to one study. |
| IFAC 2014, refinery Loop 2 | Five of seven pre-maintenance recordings exhibited significant oscillation. Following valve maintenance the authors reported no significant oscillation. | Historical maintenance outcome. The illustrated actuator position is estimated. Scoring a measured-travel check requires physical travel feedback. |
| ISDB BAS6 and BAS7 | BAS7 is documented as recorded after controller detuning, with stiction still present. Both raw exports elicited a mode-history check. | The outcome assessor returned **Inconclusive**. The records supply sample time without a verified asset link and timezone-resolved intervention sequence. No numeric benefit is assigned. |

Evidence pins (selected sections read): [ADCONIP industrial case, section D and Tables III–IV](https://skoge.folk.ntnu.no/prost/proceedings/adconip-2014/pdf/SUBS81TO100/0098/0098_FI.pdf), SHA-256 `d88f414934541e1719b56129f9ff16bd08460aa6e5b35e3dff1dbdc7be1645bc`; [IFAC industrial application and Figures 9–10](https://skoge.folk.ntnu.no/prost/proceedings/ifac2014/media/files/2374.pdf), SHA-256 `c6f4419302387780c53a0302b41efa49d8390355d1c099f09527adde6694398c`; [ISDB building loop archive](https://sites.ualberta.ca/~bhuang/Stiction-Book.htm), ZIP SHA-256 `3d79af7bc51d4597173771697d85412f658acac95df4c6139ca39eeb6a4a662b`. These public cases support shadow evaluation. Prospective evidence of engineering time saved remains open.

| Stage | Work and evidence | Decision |
| --- | --- | --- |
| First read-only release | Map a single-loop CSV, preserve file fingerprint and operating context, compare rival explanations, record the team's action and predeclared error target, append follow-up results or an inconclusive finding. | Reproduce the case locally and check that the record preserves the engineer's reasoning. |
| Days 1–30 · Discover | Recruit two sites with existing monitoring. At each site, reconstruct five recent incidents with an operator, controls engineer and maintenance lead. Record time, missing observations, wrong turns, who acted and how the outcome was learned. | If diagnosis was timely and maintenance scheduling dominated delay, redirect discovery toward prioritization. |
| Days 31–60 · Evaluate | Hide the eventual resolution on held-out incidents. Compare the team using Loop Doctor with its current tools. Include deliberate manual operation, missing feedback, multiple plausible causes and healthy loops. Review abstentions and wrong actionable advice separately. | Advance if the site considers the added evidence worth collecting and the recommendation changes a real decision. |
| Days 61–90 · Follow through | Use the tool in ordinary weekly reviews. Ask sites to own the actions. Compare repeat symptoms and error at comparable throughput. Track unresolved and abandoned cases in the denominator. | Proposed pilot hurdle: 30% lower median engineering time to a defensible next action, no increase in incorrect interventions, and one site choosing a second unit. Agree definitions and sample size with partners before measurement. |
| Later · Expand from demand | Examine recurring cross-loop interactions, constrained operation and drift in reviewed cases. Prioritize a new workspace only with an owner, useful data and a measurable site outcome. | Operational authority, integration and safety review require separate site decisions. |

Pilot recruitment, field efficacy, savings and expansion are open. A favorable before/after comparison supports follow-up discussion; contemporaneous changes can also explain it.

## Timed shadow-review study

The offline pilot records active seconds from the moment the independent review form opens until the reviewer records a first check. The study scorer requires counterbalanced unaided and assisted rows, independent reviewers, ISO timestamps consistent with active seconds, a blinded adjudicator, and a judgment for every row. It reports the full enrolled denominator and only computes paired time differences for two defensible judgments. No engineering time benefit is claimed until the study contains independent reviewer records. [Study protocol](../platform/frontend/tests/benchmarks/shadow-review-study-protocol.md)

## Offline Loop Doctor shadow pilot

For a prebuilt copy, download `loop-doctor-offline` from the successful Loop Doctor shadow pilot GitHub Actions run. Extract it, run `python -m http.server 8080` in the directory containing `pilot.html`, and open `http://localhost:8080/pilot.html`. The exported pilot runs on localhost without a plant connection.

Serve the frontend production export from localhost. From the frontend directory, run `npm ci`, `npm run build`, then `python -m http.server 8080 --directory out`. Open `http://localhost:8080/pilot.html`. This entry point opens only the historian review, requires an independent check before reveal, and stores cases separately from the demonstration workspace.

1. Import one loop's historian CSV and select the incident window before revealing advice. Record units and map only channels whose meaning is known.
2. Have the reviewer record the first observation they would collect. Keep a decision to monitor or request more evidence in the record. Reveal the tool's question and record which evidence changed the decision.
3. Record the actual action, owner, timestamp and tracking-error target. Import a comparable follow-up. Manual operation, missing usable samples or a gap can make the assessment inconclusive. Record concurrent upstream or operating changes.
4. Download the case JSON and shift handoff before clearing browser storage. In the pilot tally, count every enrolled case, including disagreements, abstentions, abandoned cases and missing follow-ups. Use the independent check and observed outcome to evaluate the recommendation separately.

### Frozen power and mining replay

All five power entries and the single mining entry from the ISDB archive imported. On all six the displayed first question was who commanded the varying output while demand stayed steady. All six abstained from a fault diagnosis. The contributor comments identify five level-control records and one temperature-control record. They provide no independent first check, action timestamp or paired follow-up. Verified first-check accuracy and field benefit are therefore unscorable on this cohort. The six identical questions establish coverage of this input pattern. They leave open whether a reviewer finds the question discriminating across different causes.

Predictions were frozen at commit `90897c0` before the comments were inspected. Reproduce them with `python platform/frontend/tests/replay_power_mining.py` (Python with SciPy and Node with TypeScript stripping). Source: University of Alberta ISDB ZIP, SHA-256 `3d79af7bc51d4597173771697d85412f658acac95df4c6139ca39eeb6a4a662b`; inspection_scope: selected_sections_read (power and mining signal arrays and contributor metadata). [Source archive](https://sites.ualberta.ca/~bhuang/ISDB.zip) · [Frozen predictions](../platform/frontend/tests/benchmarks/power-mining-predictions.json)

## Investigation evidence and pilot decision

The offline pilot records a sourced observation after the independent first check and preserves the revised investigation in the handoff. Nine fresh public chemical recordings supplied no demonstrated first-check advantage. Prioritize cases with independently measured feedback for a timed shadow trial, and keep sparse historian cases in the study denominator. [Results, limitations and independent-review protocol](../platform/frontend/tests/benchmarks/investigation-results.md)

## Sparse first-check promotion decision

Keep production advice unchanged. A blinded reversal-based candidate found three additional relevant actuator checks but also referred a likely disturbance and failed an external-cycle control. The pilot now restores the exact baseline window for independent process, output and travel inspection. [Trial results and per-case evidence](../platform/frontend/tests/benchmarks/sparse-trial-results.md)
