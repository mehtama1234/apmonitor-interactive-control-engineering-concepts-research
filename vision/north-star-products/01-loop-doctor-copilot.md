# North Star Product 01: Loop Doctor & Auto-Structurer

- **One-Line North Star:** *An automated control-loop diagnostic and structural copilot that fixes the 98% PID base layer—catching stiction, windup, negative-RGA fighting, and bad disturbance structure before anyone buys expensive MPC.*
- **Fundamental Limits Addressed:** `sample_support`, `boundary_constraint`, `feedback_or_delay`, `waiting_or_movement`
- **Grounded Themes:** Themes 1, 2, 3, 6, 11 (Volumes 1–3, 6, 10–16)
- **Key SOTA Papers:** Desborough & Miller (2002), Starr, Petersen & Bauer (2016, ABB >600k loops), Skogestad (2003 SIMC & 2004 Plantwide), Åström (2000)

---

## 1. The Industry Pain Point
Roughly **98% of regulatory loops in chemical plants are PID** (Desborough & Miller 2002), yet ABB's two-decade audit of >600,000 loops (Starr et al. 2016) shows a large share sit in manual, saturate actuators, oscillate from valve stiction, or fight neighboring loops. Plant engineers lack time to inspect hundreds of loops manually—and generic ML tools trained on passive historian data misidentify negative causal gains (`lab01`: `-0.40` vs `+2.00`).

## 2. Core SOTA Capabilities
1. **Excitation & Stiction Triage (`Layer A`):** Separates closed-loop confounding from true dynamics, flags mechanical valve stiction vs. tuning oscillation, and checks whether passive data has enough `sample_support` before fitting.
2. **Structural Recommender (`Layer B`):**
   - **RGA Pairing Guard:** Detects negative-RGA pairings (`lab06`: `-0.33` diverges vs `+1.33` converges) and uncontrolled recycle snowballs (`+40.4%` surge).
   - **Disturbance-Entry Mapper:** Recommends fast inner cascade for supply-side upsets and lead-lag feedforward for measured upstream loads (`lab03`: `-95.0%` level IAE).
   - **Mid-Ranging Coordinator:** Pairs fast limited actuators with slow delayed actuators (`lab11`: `11x` lower second-upset IAE).
3. **One-Knob SIMC + Anti-Windup Deployer (`Layer B + C`):** Generates Skogestad SIMC parameters (`tau_c >= theta`) with velocity-form / back-calculation anti-windup (`lab02`: `-78.7%` post-saturation overshoot).

## 3. Disproof / Success Metric
A plant site onboarding 100+ regulatory loops sees measurable drops in manual-mode hours, oscillation clusters, and post-saturation overshoot without touching hardware—and receives explicit "do not tune, fix valve/sensor" flags when physical `boundary_constraint` or stiction is the root cause.
