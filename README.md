# APMonitor Interactive Control Engineering — Signal-Desk OS Research Repository

Full-depth **Signal-Desk OS** synthesis of John D. Hedengren's 20-volume series [*Interactive Control Engineering: Principles and Applications*](https://apmonitor.com/apps/books/) (237 interactive browser-simulator chapters, **7,422 extracted PDF pages**, 24.4M characters across all 9 Control Technology volumes and all 11 Industry Applications volumes), triangulated with an external **3-Lens Frontier Scan** (`Academia · Industrial Lab · Industry · Gap Diagnosis`), **16 schema-validated MML research drafts** using the 5-Rung Why-Ladder + 3-Layer contract, **16 deterministic simulation labs**, and **48 NotebookLM podcast kit files**.

> **Review Gate Status:** All 16 MML packets are currently `draft_awaiting_meaning_review` (`claims_allowed: false`) pending human Meaning Review (`Accept / Revise / Reject`).
>
> **Evidence boundary:** The 16 deterministic labs are simulations with declared model inputs. `16/16 PASS` means the expected simulated behaviors reproduced; it is not evidence of plant performance, safety validation, clinical advice, field effectiveness, or savings.

## Product North Star

The Control OS is a **read-only industrial evidence-to-action platform**. Its durable unit is one Plant Case that carries bounded source evidence and data limits through competing explanations, falsifiable checks, feasible options, human decisions and actions, comparable follow-up, and a cross-shift handoff. Loop Doctor, cross-loop attribution, drift, safety, and economic workspaces contribute to that same case; none owns a separate authority to operate equipment.

The current repository is a local-first research platform for offline exports, simulations, and bounded public replays. It has no plant write path, and its checks do not establish field value or safety. Loop Doctor historian review stays in the browser. Cross-loop, drift, safety, economic, and RGA analysis use the local API by default; a non-local API host is disabled for diagnosis until the user explicitly enables parsed-input sharing for that host. Remote diagnosis additionally requires HTTPS; local loopback may use HTTP. This preference is stored in the browser for that API origin. Before enabling it, the studio lists the request fields for each analysis. Uploaded CSV files stay in the browser; diagnosis requests contain parsed inputs. If remote diagnosis is disabled, the remote endpoint is insecure, or the API is unavailable, the verified TypeScript kernel runs in the browser; Plant Case records the API host class, request-attempt state, and offline fallback reason. A browser opt-in does not replace site approval: remote diagnosis should use only a site-approved endpoint and data-handling plan. The configured API origin also serves catalog and synthetic simulation/demo routes; these routes have a separate per-origin opt-in and require HTTPS for remote use. Review their exact source-level payloads in the [browser-to-API data-flow inventory](vision/architecture/REMOTE-DATA-FLOW.md) before a site deployment. See the [full platform north star](vision/PLATFORM-NORTH-STAR.md), the [maturity roadmap](vision/ROADMAP.md), and the [partner pathway to prospective site evidence](vision/PARTNER-PATHWAYS.md). The [governed reliability-memory requirements](vision/architecture/RELIABILITY-MEMORY-GOVERNANCE.md) describe a future phase, not current product capability.

---

## Repository Map

- [`raw-material/extracted-volumes/`](raw-material/extracted-volumes/index.json) — Full text extracted from all **20 volume PDFs** (`v01`–`v20`, **7,422 pages**, 24,402,509 chars) with SHA-256 hashes of both original PDFs and extracted text.
- [`raw-material/auto-ingested/`](raw-material/auto-ingested/series-source-index.json) — 22 SHA-256 pinned syllabus & series index files (`series-topics-index.md` + `v01`–`v20`).
- [`raw-material/frontier-sources/`](raw-material/frontier-sources/index.json) — 10 SHA-256 pinned primary papers & industry surveys (Åström 2000, Skogestad 2003 & 2004, Qin & Badgwell 2003, Ellis/Durand/Christofides 2014–2016, Beal/Hedengren 2018 GEKKO, Coulson et al. 2019 DeePC, Ames et al. 2019 CBFs, Degrave et al. 2022 Tokamak RL, Desborough/Miller & ABB/Bauer LPM + Moyne/Del Castillo R2R).
- [`analysis/survey/themes-and-3-lens-survey.md`](analysis/survey/themes-and-3-lens-survey.md) — Unified 3-lens survey & gap diagnosis.
- [`analysis/findings/`](analysis/findings/INDEX.md) — Structured per-paper finding cards (`by-paper/`), Theme × Subtheme × Literature matrix, and 6-Fundamental-Limits map (`by-taxonomy/`).
- [`vision/`](vision/PLATFORM-NORTH-STAR.md) — **Platform Visionary:** Unified 3-Layer Control OS architecture, Product Opportunity Matrix, and 4 North Star Product Blueprints (`vision/north-star-products/`).
- [`research/deep-surveys/`](research/deep-surveys/) — 16 evidence-pinned deep surveys (Waves 1–4 covering all 20 volumes).
- [`mml/`](mml/) — 16 schema-validated draft 5-Rung Why-Ladder + 3-Layer MML packets pending Meaning Review (`.json` + `.md`).
- [`labs/`](labs/) — 16 deterministic pure-Python Zero-GPU verification labs (`python3 labs/run_all_labs.py` → [`data/exports/lab-verification-results.json`](data/exports/lab-verification-results.json)).
- [`data/exports/notebooklm/`](data/exports/notebooklm/INDEX.md) — **48 NotebookLM podcast kit files** (16 source docs, 16 clean 3-min writeups, 16 host prompts) synced as native Google Docs to [Google Drive (`Signal-Desk-NotebookLM/apmonitor-interactive-control-engineering-concepts-research`)](https://drive.google.com/drive/folders/1eR4s7ffwXGOBvWKzU7ykJxFprQNP90of).
- [`site/learn.html`](site/learn.html) & [`site/vision.html`](site/vision.html) — Standalone Active Learning Workbench and Interactive Platform Visionary & Findings Explorer.
- [`.github/workflows/signal-desk.yml`](.github/workflows/signal-desk.yml) — Thin reusable Signal-Desk CI + weekly Monday ingestion workflow.

---

## Research Themes & Deterministic Simulation Checks (`16/16 PASS`)

### Waves 1–2: Control Technology Spine (Volumes 1–9)
| # | Theme Slug | Volumes | Fundamental Limit | Illustrative Simulation Result |
| :-: | :--- | :--- | :--- | :--- |
| 1 | [`process-dynamics-system-identification`](mml/process-dynamics-system-identification.md) | Vol 1, 10–13, 17 | `sample_support` | Passive closed-loop log gives confounded gain `-0.40` (true `+2.00`); planned steps recover `+2.10` and `1.95x` shift across 4x tank height. |
| 2 | [`practical-pid-anti-windup`](mml/practical-pid-anti-windup.md) | Vol 2, 11–13, 19 | `boundary_constraint` | Back-calculation anti-windup cuts post-saturation overshoot by **78.7%** (`22.24` → `4.75`) and post-load IAE `253.9` → `72.8`. |
| 3 | [`feedforward-cascade-disturbance-structure`](mml/feedforward-cascade-disturbance-structure.md) | Vol 3, 10–13, 16 | `feedback_or_delay` | Fast inner flow cascade + measured demand feedforward cuts tank level IAE by **95.0%** (`10.761` → `0.534`). |
| 4 | [`override-constraint-safety-control`](mml/override-constraint-safety-control.md) | Vol 4, 11, 18, 20 | `boundary_constraint` | External reset feedback cuts override handoff delay `12.5 s` → `0.3 s` and safety-limit violations `17.3 s` (`95.19`) → **`0.0 s`** (`75.99` ≤ `80.0`). |
| 5 | [`dead-time-slow-sensors-state-estimation`](mml/dead-time-slow-sensors-state-estimation.md) | Vol 5, 14–16, 19 | `feedback_or_delay` | Exact-model Smith Predictor cuts IAE (`21.85` → `11.71`), while +35% unmodeled delay shift spikes overshoot to `0.830` (IAE `32.15`). |
| 6 | [`multivariable-coupling-plantwide-control`](mml/multivariable-coupling-plantwide-control.md) | Vol 6, 10–13, 17 | `waiting_or_movement` | Negative RGA (`-0.33`) pairing diverges (`20.99` error) vs. positive RGA (`+1.33`) convergence (`0.001`); +15% fresh feed triggers +40.4% recycle snowball. |
| 7 | [`nonlinear-stability-batch-run-to-run`](mml/nonlinear-stability-batch-run-to-run.md) | Vol 7, 8, 12, 14 | `information` | Tuned EWMA (`λ=0.3`) achieves lowest wafer RMSE (`0.545`) vs. open-loop (`3.855`) and 100% single-run over-adjustment (`0.644`, `3.9x` larger moves). |
| 8 | [`mpc-economic-optimization-frontier`](mml/mpc-economic-optimization-frontier.md) | Vol 9, 11, 17–20 | `incentive_or_proxy_gap` | Economic MPC pre-cools before peak tariffs (`2.73` vs `1.74 kW` peak) inside `[-20.5, -16.1] °C`, cutting daily electricity bill by **10.1%** (`$7.75` → `$6.97`). |

### Waves 3–4: Dedicated Nonlinear Runaway & All 11 Industry Volumes (Volumes 7, 10–20)
| # | Theme Slug | Volumes | Fundamental Limit | Illustrative Simulation Result |
| :-: | :--- | :--- | :--- | :--- |
| 9 | [`exothermic-runaway-nonlinear-stabilization`](mml/exothermic-runaway-nonlinear-stabilization.md) | Vol 7, 12–13 | `feedback_or_delay` | Detuning below unstable pole (`Kc=0.35 < 0.5`) runs away (`50.2 °C`); fast loop (`Kc=1.5, θ=0.1s`) stabilizes to `0.0 °C`; `θ=1.4s` hits pole-delay wall and runs away. |
| 10 | [`oil-gas-refining-petrochemical-control`](mml/oil-gas-refining-petrochemical-control.md) | Vol 10–13 | `boundary_constraint` | TMT-headroom furnace balancing collapses tube-metal spread (`52.8 °C` → `14.5 °C`) and raises safe feed throughput by **+35.0%** (`158.2` → `213.6`). |
| 11 | [`mining-metals-sparse-assay-control`](mml/mining-metals-sparse-assay-control.md) | Vol 15–16 | `sample_support` | Blast furnace slow-coke mid-ranging restores fast coal near center (`-0.33`), cutting saturation `36.5 h` → `5.75 h` and second-upset IAE `137.0` → **`12.1`** (`11x`). |
| 12 | [`semiconductor-virtual-metrology-r2r`](mml/semiconductor-virtual-metrology-r2r.md) | Vol 14 | `information` | Under `+0.08/wafer` linear chamber drift, single-EWMA retains `+0.262` mean bias (`RMSE 0.370`); Double-EWMA eliminates bias (`-0.001`) and cuts RMSE to `0.276`. |
| 13 | [`grid-energy-storage-dispatch-control`](mml/grid-energy-storage-dispatch-control.md) | Vol 17 | `incentive_or_proxy_gap` | Arbitrage-only drains SOC and trips under-frequency (`58.98 Hz`, `2.0 MWh` shortfall); 25% SOC reserve arrests generator trip cleanly (`59.88 Hz`, `0` shortfall). |
| 14 | [`nuclear-fusion-protection-plasma-control`](mml/nuclear-fusion-protection-plasma-control.md) | Vol 18 | `boundary_constraint` | On a 9x asymmetric PWR pressurizer spray/heater pair, gain-scheduled split-range control cuts heater-spray reversals **3x** (`9` → `3`). |
| 15 | [`biological-human-sparse-safety-control`](mml/biological-human-sparse-safety-control.md) | Vol 19 | `sample_support` | On a 3.2x insulin-sensitive patient, naive insulin stacking crashes glucose to `68.8 mg/dL` (`40 min` hypoglycemia); IOB-aware asymmetric control stays at `96.4 mg/dL` (`0 min` hypo). |
| 16 | [`motion-robotics-contact-allocation`](mml/motion-robotics-contact-allocation.md) | Vol 20 | `waiting_or_movement` | Fixed-gain steering tracks at `5 m/s` (`0.0025 m`) but diverges violently at `25 m/s` (`>10 m`); speed-normalized Stanley law converges cleanly at both speeds (`0.0000 m`). |


## Loop Doctor historian review

Open **Loop Doctor → Loop review**. Upload a baseline CSV, map signals, review competing explanations, and record the team's actual decision. Import a comparable follow-up to measure the outcome. Labeled example exports are included in the import form. Case processing runs locally in the browser and works with the static studio. Use localhost or HTTPS for file fingerprinting. Browser storage retains summaries and review notes on the same device and origin; each browser tab keeps its own active-case selection. Ordinary case removal clears the local case and linked workspace history from this browser, while exported copies remain outside its reach.

[North star](vision/PLATFORM-NORTH-STAR.md) · [Pilot roadmap](vision/ROADMAP.md) · [CSV contract and example walkthrough](vision/north-star-products/01-loop-doctor-copilot.md)

## CSV import contract across workspaces

Loop Doctor, cross-loop/counterfactual, Drift Guardian, Safety Shield, and Economic Twin now use the same strict, quote-aware CSV parser. It handles a UTF-8 BOM, comma/semicolon/tab delimiters, CRLF line endings, quoted delimiters, escaped quotes, and multiline quoted fields. It rejects malformed quoting, duplicate or empty headers, and rows with a different column count. Numeric blank cells remain missing values and are excluded from analyses instead of becoming zero. Workspace-specific signal aliases, thresholds, and analysis rules remain distinct. Row positions and timestamp assessments refer to parsed data records after blank-line removal; canonical UTC bounds are emitted only for complete, strictly increasing timezone-aware timestamps.

## Diagnosis request bounds

Browser kernels and FastAPI apply the same limits: diagnosis series contain at most 30,000 samples; cross-loop requests contain at most 16 loops and must fit a 50-million-work budget computed from loop pairs, aligned samples and searched lag positions; RGA matrices are at most 7 × 7; and tariff dispatch remains within 4–72 hourly prices. The browser rejects inputs at the matching local analysis boundary, while FastAPI returns HTTP 422 for oversized or over-budget requests. The API also caps POST, PUT, and PATCH request bodies at 16 MiB before JSON validation. These checks bound accepted diagnosis inputs; they are not server authentication, deployment quotas, or a site resource guarantee.

## Verify a Plant Case Bundle offline

The local verifier lets a reviewer check an exported Plant Case JSON file without opening the studio. It validates the v1 schema and canonical bundle SHA-256, then independently hashes any original evidence files supplied by source ID. When a case includes the original mapping and row bounds, it also rebuilds each baseline and follow-up summary from those source rows and compares the result and registered time bounds with the case record. Summary reconstruction reads CSVs only up to the same 32 MB limit as the browser importer. It reports workspace evidence hashes missing from the source register and cases where a workspace hash maps to more than one registered source window. The tool makes no network requests and does not upload case or evidence data.

From the repository root, run:

```sh
node --experimental-strip-types platform/frontend/tools/verify-plant-case.mjs path/to/case.json
node --experimental-strip-types platform/frontend/tools/verify-plant-case.mjs path/to/case.json \
  --source "baseline-source-id=path/to/original-baseline.csv" \
  --source "followup-source-id=path/to/original-followup.csv"
```

Run once without mappings to see the bundle's source IDs and names. Supply each source mapping to verify its original bytes against the registered fingerprint and reconstruct review summaries where the bundle contains mappings and source-row bounds. The `sources` and `windowReconstruction` report sections distinguish verified evidence from missing files, missing reconstruction details, and mismatches. A separate `processAudit` section checks shadow-review timing, event ordering, action/follow-up consistency, and pending workflow state; its `consistent`, `incomplete`, or `inconsistent` status never changes the cryptographic bundle status. Historical actions that predate a recorded first review are marked as information and do not count as prospective first-check timing. Exit 0 means the bundle, supplied sources, reconstructed review windows, references, and applicable process checks passed; exit 1 means invalid bundle/source/window data or an inconsistent process timeline; exit 2 means a valid record is incomplete because source evidence or process metadata is missing. SHA-256 establishes content identity only; it does not prove authorship, site approval, or operational authorization.

## Preserve corrections as a Plant Case revision history

The offline revision-history tool wraps an existing v1 case as an origin revision, then appends corrected bundles without replacing earlier bundle contents. Each correction records a declared reviewer role, timestamp, reason, prior bundle SHA-256, and mechanically derived changed JSON paths. The history has per-revision and whole-history SHA-256 checksums and is capped at 32 MB. It does not authenticate a person, prove the origin bundle's earlier history, or establish site approval. The first wrapped v1 bundle is explicitly marked as having unknown prior authorship/history.

By default, the CLI timestamps that wrapping operation at execution time. For a controlled backfill or deterministic reproduction, `--origin-recorded-at` accepts an explicit offset-aware timestamp; correction metadata flags are reserved for later appended revisions.

## Package a Plant Case for independent audit

The v2 audit packager creates one ZIP containing a Plant Case bundle or full revision history, an audit report, and only the original CSV files you explicitly map. It checks each selected source against the registered SHA-256 before packaging and verifies the archive contents again offline. No source files are added implicitly. The manifest pins the verifier implementation and reports its Python, Node, and zlib versions; verification requires those same code hashes and runtime majors, so use this repository at the recorded implementation revision. The archive carries the evidence and mappings, not verifier code. Bundle and history files and each source are limited to 32 MB; the complete uncompressed package is limited to 256 MB.

```sh
python3 platform/frontend/tools/plant-case-audit-package.py pack path/to/case.json \
  --source baseline-source-id=path/to/baseline.csv \
  --source followup-source-id=path/to/followup.csv \
  --output path/to/case-audit.zip

python3 platform/frontend/tools/plant-case-audit-package.py verify path/to/case-audit.zip
```

For a revision history, map sources by revision, such as `--source 1:baseline-source-id=path/to/baseline.csv`; map each revision separately even when revisions refer to the same file. Exit 0 means verification passed, exit 1 means invalid data or integrity failure, and exit 2 means valid but incomplete process or source evidence. The manifest and hashes detect file and verifier changes but do not authenticate a reviewer or establish permission to share original historian data. Use the package only under the site's approved storage and transfer rules.

## Hand off a casebook across shifts

In **Loop Doctor**, use **Download full casebook handoff (JSON)** to export the ordinary cases currently stored in this browser, and **Import verified casebook JSON** to restore them on another browser. The browser validates the outer digest, every Plant Case and history, and the regenerated consolidated handoff before writing. It preflights known case, workspace-event, and revision conflicts across the full file before the first write, then applies every case under one cross-tab lock with a portfolio recovery journal. A quota failure before the journal is written makes no changes; a later failure rolls back all case, workspace, history, deletion-marker, case-list, and active-selection changes. If the browser closes during the import, the next case-history operation or load rolls the pending journal back before exposing the data. Existing local histories must be current with the casebook bundle. Study-sealed cases are kept separate.

The casebook packager puts multiple explicit ordinary Plant Case bundle files, optional matching correction histories, and one consolidated `SHIFT-HANDOFF.txt` in a ZIP. The human-readable handoff is regenerated and compared with the included case bundles at verification and extraction. Sealed shadow-evaluation records remain under their study protocol and are rejected. It verifies each nested case/history checksum before packing and again before extraction; history must end at the included bundle revision. It rejects duplicate case IDs, mismatched histories, unlisted or unsafe archive paths, tampered members, and overwrite of an existing output. Original historian CSV bytes are not stored in the browser and are never included by this tool; use the independent-audit package above when original sources are explicitly authorized and mapped.

For byte-reproducible output from the same ordered input files, pass a fixed whole-second UTC `--created-at`; ZIP member times and file permissions are normalized. Without it, the pack records the current UTC creation time. Use the same fixed time for a later audit package that embeds this casebook.

```sh
python3 platform/frontend/tools/plant-casebook-package.py pack \
  --case path/to/case-1.json --history path/to/case-1-history.json \
  --case path/to/case-2.json \
  --created-at 2026-12-05T10:00:00Z \
  --output shift-casebook.zip

python3 platform/frontend/tools/plant-casebook-package.py verify shift-casebook.zip
python3 platform/frontend/tools/plant-casebook-package.py extract shift-casebook.zip \
  --output-dir extracted-casebook
```

Import each extracted history through **Import Plant Case Revision History JSON**; for a case without a history, use **Import Plant Case Bundle JSON**. Existing conflict checks still apply case by case. The ZIP and its member hashes establish content integrity only. They do not authenticate the sender, prove a recorded action occurred, grant permission to share case data, or establish site approval. The utility requires Python 3.10+ and Node.js 22+ and limits each member to 32 MiB and total contents to 256 MiB.

## Package a casebook for independent evidence audit

When an independent reviewer needs both a multi-case handoff and original historian bytes, use the separate casebook audit package. Start from the verified casebook ZIP above. Add source files only through explicit mappings; the tool checks each file against the registered SHA-256, re-runs the bundle and revision-history auditors, and places the casebook, source bytes, and recomputable reports in one offline ZIP. Identical source bytes are stored once even when several cases or revisions reference them. The v2 manifest pins the complete verifier implementation file set and Python/Node/zlib runtime versions; verification refuses a changed implementation or runtime major, so auditors must use the recorded repository revision.

For a case with no correction history, map `CASE_ID:SOURCE_ID=PATH`. For a case with a revision history, map `CASE_ID:REVISION:SOURCE_ID=PATH` for each source and revision you are supplying. A final-revision mapping also feeds the current bundle audit. Unmapped evidence stays visible as incomplete.

To avoid transcribing opaque case and source IDs, generate a digest-pinned CSV map from the verified casebook. Fill its `path` column with source files you are authorized to include; relative paths resolve from the map file's directory. The recorded digest is checked against the selected casebook again when packaging, so a map from an earlier casebook is rejected.

For byte-reproducible archive output from the same input order and verifier runtime, supply a fixed UTC timestamp with `--created-at`. The packager normalizes ZIP timestamps and file permissions; without this option, it records the current UTC creation time.

```sh
python3 platform/frontend/tools/plant-casebook-audit-package.py template shift-casebook.zip \
  --output source-map.csv
# Fill the path column in source-map.csv with explicitly selected files.
python3 platform/frontend/tools/plant-casebook-audit-package.py pack shift-casebook.zip \
  --source-map source-map.csv \
  --created-at 2026-12-05T10:00:00Z \
  --output shift-evidence-audit.zip

python3 platform/frontend/tools/plant-casebook-audit-package.py verify shift-evidence-audit.zip
```

Verification checks the recorded auditor identity, inner casebook, every source hash, each case and revision against supplied bytes, and the stored reports. Exit 0 means complete checks passed; exit 2 means structurally valid but incomplete evidence; exit 1 means invalid content, integrity, or verifier identity. Source files are never inferred from browser storage and are included only when the operator names them. The package is unsigned: hashes verify bytes and lineage, not who created a file, where it came from, or whether the site authorized its transfer. Source and report members are limited to 32 MiB each, the embedded casebook to 256 MiB, and the complete outer package to 512 MiB.

## Package a shadow study for independent scoring

The study packager carries the frozen protocol, its freeze record, exposure CSV, full screening/enrollment ledger, Plant Case bundles, and optional source CSVs from an explicit source map. It runs the existing scorer before packaging and re-runs it during offline verification, checking protocol and analysis-dependency hashes, event chronology, complete denominators, exposure-to-case evidence, follow-up consistency, and supplied source bytes. The dependency hash covers the full frontend source tree and locked build dependencies, scorer, Plant Case/source verifier, and shared ZIP format helper. Any source change, including the packaging workflow, changes that dependency identity; repeat the local protocol freeze against the intended analysis revision before scoring new study records. Original source files are included only when named in the map. The archive does not include the scorer executable; verify it from this repository and the same analysis revision recorded by the protocol freeze.

For byte-reproducible output from the same ordered inputs and analysis runtime, pass a fixed whole-second UTC `--created-at`; ZIP member times and permissions are normalized. Without it, the package records the current UTC creation time. Use the same timestamp when reproducing an enclosing casebook audit.

```sh
python3 platform/frontend/tools/study-audit-package.py pack exposures.csv \
  --enrollment enrollment.csv --case-bundles path/to/case-bundles \
  --protocol site-protocol.md --protocol-freeze protocol-freeze.json \
  --source-map source-map.csv --created-at 2026-12-05T12:00:00Z \
  --output shadow-study-audit.zip

python3 platform/frontend/tools/study-audit-package.py verify shadow-study-audit.zip
```

Without a source map, the report clearly says original source bytes were not checked. Exit 0 means the ledger/case audit is consistent, exit 1 means integrity or consistency failure, and exit 2 means valid but incomplete evidence. A ready protocol freeze is a local hash and chronology check: it does not authenticate approvals or prove that a study was run. The study counts and adjudications remain site-governed evidence.

Current exposure rows use basis version 2, which binds the stored controller-output (`request`) mapping. The scorer preserves old v1 rows for audit continuity and reports their count separately; v1 did not bind that mapping. Updating the preregistration template changes its frozen SHA-256, so any earlier local freeze must be repeated before scoring.

From the repository root, wrap a first bundle:

```sh
node --experimental-strip-types platform/frontend/tools/plant-case-history.mjs \
  --bundle path/to/case.json --output path/to/case-history.json
```

After preparing and verifying a corrected v1 bundle, append it to the existing history. The output is a new file; the CLI refuses to overwrite any existing history:

```sh
node --experimental-strip-types platform/frontend/tools/plant-case-history.mjs \
  --bundle path/to/corrected-case.json --history path/to/case-history.json \
  --actor-role "controls engineer" \
  --reason "Corrected disposition after reviewing missing travel evidence." \
  --recorded-at 2026-12-05T09:00:00Z \
  --output path/to/case-history-revision-2.json
```

This is a local portable correction record; it does not revise frozen study rows or authorize retention/reuse. Loop Doctor lets reviewers explicitly record/download a revision history and import it into a browser. Case edits are not snapshotted automatically; record a new revision after changes that should be preserved in the correction chain. Conflicting or older local histories are rejected. Ordinary case import rejects records marked for shadow evaluation, which remain governed by their study protocol. Removing an ordinary local case also removes its local revision history, while downloaded history files remain outside browser deletion.

## Audit a complete Plant Case revision history

The history verifier validates the full revision chain and then runs the standalone bundle verifier on every revision. Supply original files per revision to verify each source fingerprint and reconstruct that revision's baseline and follow-up windows. Revision numbers are one-based; a reused file must be mapped for each revision where it appears.

```sh
node --experimental-strip-types platform/frontend/tools/verify-plant-case-history.mjs \
  path/to/case-history.json \
  --source "1:baseline=path/to/original-baseline.csv" \
  --source "2:baseline=path/to/original-baseline.csv" \
  --source "2:follow-up-1=path/to/original-followup.csv"
```

The JSON report keeps each revision's bundle digest, declared correction metadata, changed paths, source checks, process audit and window reconstruction together. Exit 0 means all supplied and applicable checks pass; exit 1 means the history, source, window or process chronology is invalid; exit 2 means valid history with missing sources or incomplete process evidence. Hashes verify content and lineage only; they do not authenticate a person, site approval, or whether an action occurred.

The timed shadow-study scorer can reconcile the full enrollment ledger and exposure CSV with exported Plant Case bundles:

```sh
python platform/frontend/tests/score_shadow_reviews.py exposures.csv \
  --enrollment enrollment.csv --case-bundles case-bundles/ \
  --source-map source-map.csv
```

For a prospective run, freeze the completed site protocol before screening, then add `--protocol-freeze freeze.json --protocol site-preregistration.md` to the scorer command. This verifies protocol/template and full analysis dependency hashes—including freeze creation and study audit package tooling—and that screening, enrollment, and exposure timestamps follow the freeze; it does not authenticate site approval.

Bundle filenames do not determine identity; the scorer links by the exact opaque case ID inside each bundle. With `--case-bundles`, every exposure's `evidence_ref` must contain at least one full `sha256:<64 hex>` token, every `sha256:` marker must be exactly 64 hexadecimal characters, and every token must be registered in that same case bundle. Each exposure also requires `exposure_basis_sha256`: the browser records a deterministic fingerprint over the frozen advice, baseline scope, and independent check before revealing the recommendation, and the scorer recomputes it from the Plant Case. This detects a row-to-case basis mismatch; it does not authenticate the reviewer or prove that advice was actually viewed. The report retains missing enrolled bundles, extra bundles, duplicate IDs, unlinked evidence references or exposure bases, ledger/follow-up mismatches, and any case where a non-comparable Drift Guardian result is paired with an `Improved` outcome. `--source-map-template` prints the required `case,source_id,path` columns; paths may be relative to the map file. Include a row for every registered source that should be independently checked. A wrong or unreadable source is invalid, and an omitted source remains visibly incomplete. Without `--source-map`, original source bytes are not opened. Exit 0 means linked records and any mapped source bytes are consistent; exit 1 means an invalid or contradictory record; exit 2 means the audit is incomplete. This local crosswalk makes no network requests and does not establish site approval or field benefit.

Run the offline contract coverage with `cd platform && make test`; this does not open a browser or build the static application.

## Running the Full-Stack Platform

The studio serves the four analysis workspaces and the read-only historian review. Start with **Loop Doctor → Upload baseline CSV** for a real export. Select **Shadow evaluation** to record an independent first check before revealing advice. **Download Plant Case Handoff (TXT)** carries baseline, follow-up, and linked workspace input fingerprints; per-source windows, coverage and data-quality limits where recorded; workspace scope with counts, excluded CSV row ranges, and a time-axis assessment with canonical UTC bounds only when offset-aware timestamps are complete and ordered; distinct controller request / selected command / measured travel signal roles; competing explanations and next checks; the independent first check; the team's disposition and action owner; follow-up reason, observed change, shift observation, drift comparability, or explicit pending status; and each linked analysis engine, package version, build revision, result evidence class, and input evidence class. A simulation or replay cannot be labeled as an observed result; the local store and Plant Case importer enforce that boundary. Unpinned builds are labeled `unreleased`. It marks workspace fingerprints that lack a matching source-register entry, including older bundles. The neighboring fleet heatmap uses simulated loops and supports diagnosis filtering in live and offline mode.

The Studio's visual foundation uses the generated Signal Desk UI static kit at `site/sd-kit`, pinned by `site/site.json`; application-specific styles and the backend source indicator are documented in the [frontend guide](platform/frontend/README.md). API calls use the configured `NEXT_PUBLIC_API_URL`, with explicit remote-traffic consent and browser-side fallbacks described above.

The [platform acceptance criteria and pilot decision](vision/ROADMAP.md) link to the public replay and case-level scores. From `platform`, `make test-evidence` reproduces the pinned public cohort predictions, overlap audit, casebook and sparse-trial scores. The event-window replay checks 130 whole-file and prefix results; other frozen cohorts retain their own denominators and limits. These historical and synthetic checks do not substitute for independent site decisions or outcomes. After building, `make test-browser` exercises offline and API journeys, refresh, import/export, comparability holds and `/pilot`; set `CONTROL_OS_BACKEND_PYTHON` to the backend interpreter when Python Playwright runs in a separate environment.

From a clean checkout at the repository root, run `CONTROL_OS_BUILD_REVISION="$(git rev-parse HEAD)" docker compose -f platform/docker-compose.yml up --build` to pin both container builds to that commit. Do not use the commit SHA for a worktree with local edits; leave the variable unset so linked analyses are honestly marked `unreleased`.
Open the public product site at http://localhost:3000, the operator studio at http://localhost:3000/studio, and the interactive API at http://localhost:8000/docs. The public pages are `/`, `/platform`, `/workspaces`, and `/trust`; `/pilot` and `/study` remain the historian review and shadow study routes.

The Compose development profile binds both ports to host loopback, runs each service without root privileges on a read-only root filesystem, drops Linux capabilities, blocks privilege escalation, and exposes service health checks. This reduces accidental LAN exposure and container write access for local evaluation. It is not an authenticated production deployment or an industrial security review; a site must separately approve identity, network policy, TLS termination, logging, patching, and data retention.

To avoid local port conflicts, set `CONTROL_OS_API_PORT` and `CONTROL_OS_STUDIO_PORT`; if changing the API port, also set `NEXT_PUBLIC_API_URL` to `http://localhost:<api-port>` before building. If a network proxy uses a private CA, set `BUILD_CA_BUNDLE_FILE` to its PEM bundle. BuildKit mounts that bundle only during dependency installation; it is not copied into the runtime images, and normal TLS verification stays enabled.

Container base images and backend Python dependencies are pinned by digest/hash for repeatable builds. `platform/backend/uv.lock` is the source of Python dependency truth, and the container installs its hash-verified runtime export only. Dependabot checks the frontend/backend Dockerfiles, npm and Python dependencies, and GitHub Actions weekly so image digest and package updates can be reviewed through ordinary pull requests.

When changing backend dependencies, edit `platform/backend/pyproject.toml` and run `make -C platform update-python-lock`; CI checks that `uv.lock` and the container's hashed runtime export still match the project definition.
CI installs the `test`, `audit`, and `verification` extras from the same lock in one hash-checked export. The verification extra supplies Playwright for browser journeys and SciPy for public replays. CI also runs `pip-audit` against the exact runtime export. Run that check locally after installing the audit extra with `uv sync --locked --extra audit` from `platform/backend`, then `uv run pip-audit --requirement requirements-runtime.txt --strict`.

## Verify an offline studio release

CI uploads the static studio with `control-os-release-manifest.json`. The manifest lists every exported file's size and SHA-256, records the frontend build revision and hashes the frontend and backend dependency inputs. On trusted push and manual runs, GitHub Actions is configured to attach GitHub OIDC/Sigstore build provenance to this manifest; pull-request runs upload an artifact for review but do not publish an attestation. The manifest's hash list covers the rest of the static files. After extracting the artifact, verify its contents against the matching checkout with:

```sh
python3 platform/scripts/offline_release_manifest.py verify \
  --artifact-dir path/to/extracted/frontend-out \
  --repository-root .
```

Without `--repository-root`, the verifier still checks every studio file but cannot compare the recorded dependency hashes to a checkout. The manifest detects content changes; GitHub provenance, when present, separately identifies the workflow identity that attested to those manifest bytes. On a recent GitHub CLI, verify an extracted manifest with `gh attestation verify control-os-release-manifest.json --repo mehtama1234/apmonitor-interactive-control-engineering-concepts-research`; keep the repository identity pinned to the expected project. A configured workflow step is not a completed hosted run, and provenance does not establish site approval or field value. The release contains the public and synthetic examples bundled with the static app, not site historian data; its runtime API behavior remains subject to the configured consent and HTTPS controls.

For native development, use Python 3.12 and Node.js 22 or later. In `platform/backend`,
create an isolated environment, install the locked runtime and test dependencies with `uv sync --locked --extra test`, adding `--extra verification` when running browser or public-replay checks, then run
`uv run uvicorn app.main:app --reload`. In a second terminal, run `npm ci`
and `npm run dev` from `platform/frontend`. Set `NEXT_PUBLIC_API_URL` before building to change the API origin.

The studio runs deterministic teaching simulations. With the API offline it reads recorded
runs from `public/demo`. To refresh these, run `uv run python export_static.py` in the backend.
From `platform`, `make dev` launches Compose, `make test` checks backend contracts, frontend units and types, discovered Python suites, and labs without rewriting the timestamped lab export,
`make test-compose` builds and smoke-checks the hardened containers, health checks, loopback bindings, API URL, and `/pilot` and `/study` routes,
and `make export-static` regenerates snapshots and builds the static studio under `frontend/out`.
Set `PYTHON` to the backend environment's interpreter when invoking Make.
For a complete offline handoff, run `make release-artifact`. This regenerates demo snapshots, builds the static studio with the declared build revision, creates its manifest, and verifies every exported file and dependency input in order. Set `CONTROL_OS_BUILD_REVISION` to a commit SHA for a clean checkout; local worktree builds default to `unreleased`. The individual `release-manifest` and `verify-release-manifest` targets remain available when the static export already exists.

To authenticate a release manifest, Plant Case, casebook, or audit ZIP with a detached signature, use `node --experimental-strip-types platform/frontend/tools/artifact-attestation.mjs`. The tool creates encrypted Ed25519 PKCS#8 keys, keeps the private key mode at `0600`, and signs the artifact's SHA-256, filename, and declared artifact kind (`plant-case-bundle`, `casebook-audit-archive`, `offline-release-manifest`, and other documented categories). When `sign` is used without `--signer-role`, it writes the compatible v2 file attestation. With `--signer-role`, it writes a v3 role-bearing attestation whose signature also binds that role. For a release manifest, `make attest-release` reads the encrypted key path from `CONTROL_OS_SIGNING_PRIVATE_KEY_FILE` and the *name* of the secret passphrase variable from `CONTROL_OS_SIGNING_PASSPHRASE_ENV`; it writes a separate `.attestation.json` file. Verify using `make verify-release-attestation` with the trusted public-key path and its independently pinned 64-character SHA-256 fingerprint. For other artifacts, pass `--artifact-kind` to `sign`; `verify` can require the same value with `--artifact-kind`. Keep private keys in an approved secret store and distribute/pin trusted public keys through a separate trusted channel. A valid signature proves that the private key signed those exact bytes under that filename and category; a v3 signature also binds the signer's declared role. It does not identify a person or site without a trusted key-to-identity/authorization record, nor prove data rights, reviewer conduct, or that recorded actions occurred. Signatures supplement rather than replace the package's internal hash and source verification.

The same tool can verify against a site-managed signer roster with `verify-policy`. Before a site root signs a roster, run `check-policy --policy POLICY.json`; `sign --artifact-kind signer-policy` repeats these semantic checks and refuses malformed or currently invalid policies. The artifact must be signed with v3 `--signer-role`, and verification requires that signed role to equal `--required-role`; the signer must also be authorized for that role and artifact kind by the roster. This prevents a verifier from relabeling the key's intent after signing. Verification also requires the exact policy SHA-256 to be pinned out of band, the policy file's detached `signer-policy` attestation, and the root public key plus independently pinned root fingerprint. The policy scopes signer fingerprints to opaque principal IDs, roles, artifact kinds, and validity/revocation state. Use the CLI usage output for the required paths and flags. This is an offline verifier primitive: it does not distribute or refresh policy, establish that a root belongs to a site, authenticate the principal crosswalk, provide trusted signing time, or enforce policy inside case capture, `/pilot`, or `/study`. Site operators must own root custody, policy issuance, digest distribution, rotation, expiry and revocation handling before treating any principal as site-authorized. A policy digest pin must be updated through a separate trusted channel when policy changes.

The portable JSON Schema contracts for [Plant Case Bundle v1](platform/schemas/plant-case-v1.schema.json), [Plant Case History v1](platform/schemas/plant-case-history-v1.schema.json), [paired shadow-review study case v2](platform/schemas/shadow-review-study-case-v2.schema.json), [v2 attestations](platform/schemas/artifact-attestation-v2.schema.json), [role-bearing v3 attestations](platform/schemas/artifact-attestation-v3.schema.json), and the [v1 signer policy](platform/schemas/signer-policy-v1.schema.json) are maintained beside their verifier contracts. They check portable record shape; checksums, case lineage, cross-workspace consistency, follow-up recomputation, assignment commitments, session chronology, cryptographic key matching, cross-field time windows, policy freshness, and root trust still require verifier or site-governance checks. Plant Case schema migration remains explicit future work; v1 records are not silently upgraded.

The [proposed site trust operations runbook](vision/architecture/SITE-TRUST-OPERATIONS.md) describes the bootstrap and lifecycle decisions a site would need to own before using signer policy for a real workflow. It is a review document, not an implemented policy service or approved partner procedure.

For one complete readiness run, execute `make verify-platform` from `platform/`. It runs dependency lock/security checks, `test`, `test-browser`, `test-evidence`, `test-compose`, and `release-artifact` in order, stopping on the first failure. The dependency gate checks the Python lock/export, audits the backend runtime requirements, and runs `npm audit` against the frontend lock. It writes an unsigned JSON receipt and per-step logs under `platform/verification/`. The receipt binds the base commit and a digest of tracked and non-ignored worktree inputs, records step exit codes, durations, and log hashes, and names the exact offline release manifest by SHA-256. Dirty worktrees are supported and identified by that digest. Passing these software gates does not establish site approval, partner usefulness, or field efficacy.

## Website

`site/index.html` is the course's start page, built from the signal-desk-ui kit: one page for each unit, a sources page
with every number, its source and where in it, and the kit's own CSS, one script and fonts in `site/sd-kit/`. It makes
no network request.

To rebuild it, with a signal-desk-ui checkout beside this one (run `npm ci` there once):

```bash
scripts/build_site_from_kit.sh ../signal-desk-ui
```

Open `site/index.html` in a browser; the folder also works from any static host. `site/site.json` records the kit
commit and the export date.
