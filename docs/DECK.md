---

<!-- Slide 1 -->

Core Thesis · Slide 01

# Control Loops Fail When They Ignore Physical Limits, Delays, Coupling, and Asymmetric Risk

- **Status:** `review_status: draft_awaiting_meaning_review` · `claims_allowed: false`
- **Grounded In:** `research/deep-surveys/*.md` (16 surveys) and `data/exports/lab-verification-results.json` (16 labs)

**Why do textbook controllers wind up, diverge, or trip real plants, and how do sixteen physical mechanisms turn delays, limits, coupling, and asymmetric risk into reliable control?**

- **16 Verified Mechanisms:** Spanning system identification, PID anti-windup, feedforward/cascade, overrides, dead time, RGA/recycles, R2R, Economic MPC, runaway reactors, refining, mining, semiconductors, grid storage, nuclear/fusion, artificial pancreas, and vehicle steering.
- **Five Fundamental Limits:** `sample_support`, `boundary_constraint`, `feedback_or_delay`, `waiting_or_movement`, and `information` / `incentive_or_proxy_gap`.

---

<!-- Slide 2 -->

Labs 01–04 · Foundation Loops · Slide 02

## Excitation, Anti-Windup, Cascade Structure, and Override Reset Fix Single-Unit Loops

**Why do passive logs, unclamped integrators, single-loop feedback, and idle overrides fail on real valves and tanks?**

- **System Identification (`lab01`):** Passive closed-loop logs give wrong-sign gain (`-0.4002` vs. `+2.0`), while multi-level steps recover `+2.1` at $h=1$ and `+4.0969` at $h=4$ (`1.9509x` shift).
- **PID Anti-Windup (`lab02`):** Back-calculation cuts overshoot `78.66%` (`22.24` $\to$ `4.746`) and post-load IAE `253.907` $\to$ `72.811`.
- **Feedforward + Cascade (`lab03`):** Cuts peak error `0.349` $\to$ `0.0248` and IAE by `95.04%` (`10.7614` $\to$ `0.5335`).
- **Override Reset (`lab04`):** External reset tracking cuts handoff delay `12.5 s` $\to$ `0.3 s` and safety violations `17.3 s` $\to$ `0.0 s` (`75.989` vs. `95.19` peak).

---

<!-- Slide 3 -->

Labs 05–08 · Delays, Coupling, R2R & EMPC · Slide 03

## Delay Sensitivity, RGA Pairing, Blended EWMA, and Economic Objectives Govern Multi-Step Plants

**Why do delay predictors break under mismatch, negative RGA pairs diverge, and setpoint proxies waste energy?**

- **Dead Time (`lab05`):** Exact Smith Predictor cuts IAE `21.849` $\to$ `11.714`, but `+35%` delay mismatch spikes overshoot to `0.8302` (`IAE = 32.151`).
- **Multivariable RGA & Recycles (`lab06`):** Negative RGA (`-0.3333`) diverges (`20.9948` error) vs. positive RGA (`1.3333`, `0.001` error); `+15%` feed causes `+40.37%` recycle surge.
- **Run-to-Run EWMA (`lab07`):** Blended `λ=0.3` hits `RMSE = 0.5454` (`0.129` avg move) vs. `λ=1.0` (`0.6441`, `0.5094`) and open-loop (`3.8548`).
- **Economic MPC (`lab08`):** Pre-cooling (`2.733` vs. `1.738 kW` peak) stays in `[-20.5, -16.1] °C` and cuts daily cost `10.13%` (`$7.752` $\to$ `$6.966`).

---

<!-- Slide 4 -->

Labs 09–12 · Heavy Process & Semiconductor · Slide 04

## Minimum Bandwidth, Active Constraints, Mid-Ranging, and Double-EWMA Protect High-Risk Plants

**Why does detuning trigger thermal runaway, equal-outlet balancing cap furnaces, and single-EWMA lag behind drift?**

- **Exothermic Runaway (`lab09`):** Detuning `Kc=0.35 < 0.5` runs away (`50.1632 °C`); `Kc=1.5, delay=0.1 s` stabilizes (`0.0 °C`), but `1.4 s` delay runs away (`50.8006 °C`).
- **Furnace TMT Balancing (`lab10`):** Balancing `1050 °C` TMT headroom cuts spread `52.82 °C` $\to$ `14.48 °C` and lifts feed `+35.04%` (`158.17` $\to$ `213.6`).
- **Blast Furnace Mid-Ranging (`lab11`):** Slow coke mid-ranging cuts coal saturation `36.5 h` $\to$ `5.75 h`, hearth error `8.0` $\to$ `0.336 °C`, and upset IAE `137.0` $\to$ `12.07`.
- **Semiconductor Double-EWMA (`lab12`):** Cuts ramp-drift mean bias from `+0.2623` (`0.3699` RMSE) down to `-0.0011` (`0.2764` RMSE).

---

<!-- Slide 5 -->

Labs 13–16 · Grid, Nuclear, Bio & Motion · Slide 05

## Reserve Bands, Split-Range Gains, Asymmetric Risk, and Speed Normalization Close Safety Gaps

**Why do arbitrage-only batteries trip grids, symmetric PID cycle 9x sprays, and fixed gains crash at high speed?**

- **Grid Storage (`lab13`):** Arbitrage-only (`$1027.5`) trips at `58.98 Hz` (`2.0 MWh` shortfall); a `25%` reserve band (`$727.5`) holds `59.88 Hz` with `0.0 MWh` shortfall.
- **PWR Pressurizer (`lab14`):** `9x` stronger spray causes `9` reversals under symmetric PID; gain-scheduled split-range cuts reversals to `3`.
- **Artificial Pancreas (`lab15`):** Naive loop on `3.2x`-sensitive patient crashes glucose to `68.76 mg/dL` (`40.0 min` hypoglycemia); IOB-aware control holds `96.35 mg/dL` (`0.0 min`).
- **Lane Keeping (`lab16`):** Fixed gain diverges at `25 m/s` (`10.054 m` max offset); speed-normalized Stanley converges at `5 m/s` (`0.0002 m`) and `25 m/s` (`0.0 m`).
