# APMonitor Interactive Control Engineering — Signal-Desk OS Research Repository

Full-depth **Signal-Desk OS** synthesis of John D. Hedengren's 20-volume series [*Interactive Control Engineering: Principles and Applications*](https://apmonitor.com/apps/books/) (237 interactive browser-simulator chapters, **7,422 extracted PDF pages**, 24.4M characters across all 9 Control Technology volumes and all 11 Industry Applications volumes), triangulated with an external **3-Lens Frontier Scan** (`Academia · Industrial Lab · Industry · Gap Diagnosis`), **16 validated 5-Rung Why-Ladder + 3-Layer MML** plain-language packets, **16 deterministic Zero-GPU Python verification labs**, and **48 NotebookLM podcast kit files**.

> **Review Gate Status:** All 16 MML packets are currently `draft_awaiting_meaning_review` (`claims_allowed: false`) pending human Meaning Review (`Accept / Revise / Reject`).

---

## Repository Map

- [`raw-material/extracted-volumes/`](raw-material/extracted-volumes/index.json) — Full text extracted from all **20 volume PDFs** (`v01`–`v20`, **7,422 pages**, 24,402,509 chars) with SHA-256 hashes of both original PDFs and extracted text.
- [`raw-material/auto-ingested/`](raw-material/auto-ingested/series-source-index.json) — 22 SHA-256 pinned syllabus & series index files (`series-topics-index.md` + `v01`–`v20`).
- [`raw-material/frontier-sources/`](raw-material/frontier-sources/index.json) — 10 SHA-256 pinned primary papers & industry surveys (Åström 2000, Skogestad 2003 & 2004, Qin & Badgwell 2003, Ellis/Durand/Christofides 2014–2016, Beal/Hedengren 2018 GEKKO, Coulson et al. 2019 DeePC, Ames et al. 2019 CBFs, Degrave et al. 2022 Tokamak RL, Desborough/Miller & ABB/Bauer LPM + Moyne/Del Castillo R2R).
- [`analysis/survey/themes-and-3-lens-survey.md`](analysis/survey/themes-and-3-lens-survey.md) — Unified 3-lens survey & gap diagnosis.
- [`analysis/findings/`](analysis/findings/INDEX.md) — Structured per-paper finding cards (`by-paper/`), Theme × Subtheme × Literature matrix, and 6-Fundamental-Limits map (`by-taxonomy/`).
- [`vision/`](vision/PLATFORM-NORTH-STAR.md) — **Platform Visionary:** Unified 3-Layer Control OS architecture, Product Opportunity Matrix, and 4 North Star Product Blueprints (`vision/north-star-products/`).
- [`research/deep-surveys/`](research/deep-surveys/) — 16 evidence-pinned deep surveys (Waves 1–4 covering all 20 volumes).
- [`mml/`](mml/) — 16 validated 5-Rung Why-Ladder + 3-Layer MML packets (`.json` + `.md`).
- [`labs/`](labs/) — 16 deterministic pure-Python Zero-GPU verification labs (`python3 labs/run_all_labs.py` → [`data/exports/lab-verification-results.json`](data/exports/lab-verification-results.json)).
- [`data/exports/notebooklm/`](data/exports/notebooklm/INDEX.md) — **48 NotebookLM podcast kit files** (16 source docs, 16 clean 3-min writeups, 16 host prompts) synced as native Google Docs to [Google Drive (`Signal-Desk-NotebookLM/apmonitor-interactive-control-engineering-concepts-research`)](https://drive.google.com/drive/folders/1eR4s7ffwXGOBvWKzU7ykJxFprQNP90of).
- [`site/learn.html`](site/learn.html) & [`site/vision.html`](site/vision.html) — Standalone Active Learning Workbench and Interactive Platform Visionary & Findings Explorer.
- [`.github/workflows/signal-desk.yml`](.github/workflows/signal-desk.yml) — Thin reusable Signal-Desk CI + weekly Monday ingestion workflow.

---

## All 16 Thematic Pillars & Zero-GPU Verification Results (`16/16 PASS`)

### Waves 1–2: Control Technology Spine (Volumes 1–9)
| # | Theme Slug | Volumes | Fundamental Limit | Deterministic Zero-GPU Lab Result |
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
| # | Theme Slug | Volumes | Fundamental Limit | Deterministic Zero-GPU Lab Result |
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

Open **Loop Doctor → Loop review**. Upload a baseline CSV, map signals, review competing explanations, and record the team's actual decision. Import a comparable follow-up to measure the outcome. Labeled example exports are included in the import form. Case processing runs locally in the browser and works with the static studio. Use localhost or HTTPS for file fingerprinting. Browser storage retains summaries and review notes on the same device and origin.

[North star](vision/PLATFORM-NORTH-STAR.md) · [Pilot roadmap](vision/ROADMAP.md) · [CSV contract and example walkthrough](vision/north-star-products/01-loop-doctor-copilot.md)

## Running the Full-Stack Platform

The studio serves the four simulation workspaces and the read-only historian review. Start with **Loop Doctor → Upload baseline CSV** for a real export. Select **Shadow evaluation** to record an independent first check before revealing advice. **Download shift handoff** carries the selected event, signal coverage, owner, action and follow-up to the next shift. The neighboring fleet heatmap uses simulated loops and supports diagnosis filtering in live and offline mode.

The [platform acceptance criteria and pilot decision](vision/ROADMAP.md) link to the public replay and case-level scores. From `platform/frontend`, `python tests/replay_public_cases.py` checks 65 public recordings at two window sizes. After building, `python tests/studio_browser.py` exercises offline navigation and live simulation faults; set `CONTROL_OS_BACKEND_PYTHON` to the backend interpreter when Python Playwright runs in a separate environment.

From the repository root, run `docker compose -f platform/docker-compose.yml up --build`.
Open the studio at http://localhost:3000 and the interactive API at http://localhost:8000/docs.

For native development, use Python 3.12 and Node.js 22 or later. In `platform/backend`,
create an isolated environment, install the dependencies with `uv sync`, then run
`uv run uvicorn app.main:app --reload`. In a second terminal, run `npm ci`
and `npm run dev` from `platform/frontend`. Set `NEXT_PUBLIC_API_URL` before building to change the API origin.

The studio runs deterministic teaching simulations. With the API offline it reads recorded
runs from `public/demo`. To refresh these, run `uv run python export_static.py` in the backend.
From `platform`, `make dev` launches Compose, `make test` checks the backend, types and labs,
and `make export-static` regenerates snapshots and builds the static studio under `frontend/out`.
Set `PYTHON` to the backend environment's interpreter when invoking Make.
