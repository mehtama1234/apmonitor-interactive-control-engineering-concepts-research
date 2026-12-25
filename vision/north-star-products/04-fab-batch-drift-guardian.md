# Product 04: Batch and Chamber Drift Guardian

**Core Goal:** Protect chip chambers, bioreactors, and batch plants that run blind between slow lab checks by removing steady drift lag, noise chasing, and hidden chemical buildup.
**Physical Limits Covered:** Missing information and sparse measurements.
**Course Units:** Units 7, 12, and 15 (Volumes 8, 14, and 19).
**Research Anchors:** Moyne, Del Castillo, and Hurwitz (2000/2018, run-to-run chamber drift and virtual checks), Beal and Hedengren (2018, state estimation).

---

## 1. Why Slow Lab Checks Break Batch and Chip Processes

Chip etch and polishing chambers process wafers in seconds, while inspection tools measure them an hour later.
In chemical batch reactors, cold feeding can keep temperature flat while unreacted material piles up inside the tank.
Both processes run blind between sparse physical checks.

Simple single-step averaging leaves a permanent lag whenever a chamber wears down at a steady slope.
Correcting 100% of every lab reading chases measurement noise and makes consecutive runs worse.
Worse, software estimates built from live chamber signals fail silently right after a chamber cleaning changes the baseline.

## Three Physical Mechanisms Stop Linear Wear Lag and Post-Clean Blind Drift

1. **Isolated Context Memory and Checked Virtual Estimates (Layer A):**
   Separates drift memory by tool, chamber, recipe, and product so unrelated runs never pollute one another.
   Bridges long inspection queues using software estimates built from live power, gas, and light readings.
   Automatically turns those software estimates off whenever live readings step outside known calibration bounds, such as after a chamber clean.

2. **Two-State Drift and Slope Tracker (Layer B):**
   Tracks both the current offset and the per-wafer wear slope at the same time.
   Lab 12 shows this cuts steady-wear mean bias from +0.262 down to -0.001 and lowers root-mean-square error from 0.370 to 0.276.
   Blended updates avoid 100% single-run noise chasing, making recipe adjustments 3.9 times calmer in Lab 07.

3. **Hidden Buildup and Recipe Clamp Guard (Layer C):**
   Estimates unreacted chemical inventory inside batch tanks and caps feed rate rather than watching temperature alone.
   Enforces hard minimum and maximum recipe limits on every wafer or batch update.

## 3. Disproof Test

Under steady linear tool wear, average drift bias must stay near zero without raising run-to-run noise.
After any chamber clean or maintenance reset, the guardian must detect out-of-range signals and fall back to physical measurements.
If bias returns or noise grows above single-step averaging, the tracker fails the test.
