# APMonitor Interactive Control Engineering — Signal-Desk OS Research Repository

First-principles **Signal-Desk OS** synthesis of John D. Hedengren's 20-volume series [*Interactive Control Engineering: Principles and Applications*](https://apmonitor.com/apps/books/) (237 interactive browser-simulator chapters across 9 Control Technology volumes and 11 Industry Applications volumes), triangulated with an external **3-Lens Frontier Scan** (`Academia · Industrial Lab · Industry · Gap Diagnosis`), **5-Rung Why-Ladder + 3-Layer MML** plain-language packets, **Zero-GPU Python verification labs**, and **NotebookLM podcast kits**.

> **Review Gate Status:** All 8 MML packets are currently `draft_awaiting_meaning_review` (`claims_allowed: false`) pending human Meaning Review (`Accept / Revise / Reject`).

---

## Repository Map

- [`raw-material/auto-ingested/`](raw-material/auto-ingested/index.json) — 22 SHA-256 pinned primary course sources (landing page, full 237-chapter `series-topics-index.md`, and all 20 volumes `v01`–`v20`).
- [`raw-material/frontier-sources/`](raw-material/frontier-sources/index.json) — 10 SHA-256 pinned primary papers & industry surveys (Åström 2000, Skogestad 2003 & 2004, Qin & Badgwell 2003, Ellis/Durand/Christofides 2014–2016, Beal/Hedengren 2018 GEKKO, Coulson et al. 2019 DeePC, Ames et al. 2019 CBFs, Degrave et al. 2022 Tokamak RL, Desborough/Miller & ABB/Bauer LPM + Moyne/Del Castillo R2R).
- [`analysis/survey/themes-and-3-lens-survey.md`](analysis/survey/themes-and-3-lens-survey.md) — Unified 8-theme, 3-lens survey & gap diagnosis.
- [`research/deep-surveys/`](research/deep-surveys/) — 8 evidence-pinned deep surveys.
- [`mml/`](mml/) — 8 validated 5-Rung Why-Ladder + 3-Layer MML packets (`.json` + `.md`).
- [`labs/`](labs/) — 8 deterministic pure-Python Zero-GPU verification labs (`python3 labs/run_all_labs.py` → [`data/exports/lab-verification-results.json`](data/exports/lab-verification-results.json)).
- [`data/exports/notebooklm/`](data/exports/notebooklm/INDEX.md) — 24 NotebookLM podcast kit files (8 source docs, 8 clean 3-min writeups, 8 host prompts) synced as native Google Docs to [Google Drive (`Signal-Desk-NotebookLM/apmonitor-interactive-control-engineering-concepts-research`)](https://drive.google.com/drive/folders/1eR4s7ffwXGOBvWKzU7ykJxFprQNP90of).
- [`site/learn.html`](site/learn.html) — Standalone Active Learning Workbench.
- [`.github/workflows/signal-desk.yml`](.github/workflows/signal-desk.yml) — Thin reusable Signal-Desk CI + weekly Monday ingestion workflow.

---

## 8 Thematic Pillars & Zero-GPU Verification Results

| # | Theme Slug | Volumes | Fundamental Limit | Deterministic Zero-GPU Lab Result |
| :-: | :--- | :--- | :--- | :--- |
| 1 | [`process-dynamics-system-identification`](mml/process-dynamics-system-identification.md) | Vol 1, 10–13, 17 | `sample_support` | Passive closed-loop log gives confounded gain `-0.40` (true `+2.00`); planned steps recover `+2.10` and `1.95x` shift across 4x tank height. |
| 2 | [`practical-pid-anti-windup`](mml/practical-pid-anti-windup.md) | Vol 2, 11–13, 19 | `boundary_constraint` | Back-calculation anti-windup cuts post-saturation overshoot by **78.7%** (`22.24` → `4.75`) and post-load IAE `253.9` → `72.8`. |
| 3 | [`feedforward-cascade-disturbance-structure`](mml/feedforward-cascade-disturbance-structure.md) | Vol 3, 10–13, 16 | `feedback_or_delay` | Fast inner flow cascade + measured demand feedforward cuts tank level IAE by **95.0%** (`10.761` → `0.534`). |
| 4 | [`override-constraint-safety-control`](mml/override-constraint-safety-control.md) | Vol 4, 11, 18, 20 | `boundary_constraint` | External reset feedback cuts override handoff delay from `12.5 s` to `0.3 s` and safety-limit violations from `17.3 s` (`95.19`) to **`0.0 s`** (`75.99` ≤ `80.0`). |
| 5 | [`dead-time-slow-sensors-state-estimation`](mml/dead-time-slow-sensors-state-estimation.md) | Vol 5, 14–16, 19 | `feedback_or_delay` | Exact-model Smith Predictor cuts IAE (`21.85` → `11.71`), while +35% unmodeled delay shift spikes overshoot to `0.830` (IAE `32.15`). |
| 6 | [`multivariable-coupling-plantwide-control`](mml/multivariable-coupling-plantwide-control.md) | Vol 6, 10–13, 17 | `waiting_or_movement` | Negative RGA (`-0.33`) pairing diverges (`20.99` error) vs. positive RGA (`+1.33`) convergence (`0.001`); +15% fresh feed triggers +40.4% recycle snowball. |
| 7 | [`nonlinear-stability-batch-run-to-run`](mml/nonlinear-stability-batch-run-to-run.md) | Vol 7, 8, 12, 14, 18, 19 | `information` | Tuned EWMA (`λ=0.3`) achieves lowest wafer RMSE (`0.545`) vs. open-loop (`3.855`) and 100% single-run over-adjustment (`0.644`, `3.9x` larger moves). |
| 8 | [`mpc-economic-optimization-frontier`](mml/mpc-economic-optimization-frontier.md) | Vol 9, 11, 17, 18, 20 | `incentive_or_proxy_gap` | Economic MPC pre-cools before peak tariffs (`2.73` vs `1.74 kW` peak) inside `[-20.5, -16.1] °C`, cutting daily electricity bill by **10.1%** (`$7.75` → `$6.97`). |

---

## Local Verification Commands

```bash
# Validate all 8 MML packets against 5-Rung Why-Ladder + Plain-Language gates
for f in mml/*.json; do python3 /home/antigravity/mehtama1234/frontier-signal-atlas/engine/why_ladder.py validate "$f"; done

# Run all 8 deterministic Zero-GPU labs
python3 labs/run_all_labs.py
```
