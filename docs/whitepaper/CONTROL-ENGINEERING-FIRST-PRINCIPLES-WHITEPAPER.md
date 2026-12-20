# Why Control Systems Fail — And How Physical Limits Explain Every Fix

**A Plain-Language, First-Principles Paper**
*No jargon. No buzzwords. No analogies. Only what physically happens inside real machines.*

---

## 1. The Core Problem

Factories, power grids, chemical plants, chip fabs, robots, and medical devices all rely on automatic controllers. A controller reads a measurement, compares it to a target, and moves a valve, heater, motor, or pump.

Yet in real plants, many controllers still swing back and forth, push against stops, drift away from target, or get switched off by human operators.

Why does this keep happening?

Not because people lack math. It happens because people adjust controller settings **before finding which physical limit is blocking the machine**.

When you ask "why?" five times in a row, every control failure across all sixteen units of this course hits one of **six physical limits**:

1. **Missing test movement (`sample_support`):** Quiet operating records hide how the machine actually responds to a valve move.
2. **Missing or late readings (`information`):** Slow, rare, or drifting sensors hide what the machine is doing right now.
3. **Hard physical stops (`boundary_constraint`):** A valve, cooler, or wall cannot move past 100% or past a safe ceiling.
4. **Waiting and travel time (`feedback_or_delay`):** Heat, fluid, or a signal takes time to travel, so reacting after the error arrives is too late.
5. **Two moves pulling on the same plant (`waiting_or_movement`):** Shared pipes, recycle streams, or fast-and-slow parts make controllers fight each other.
6. **Wrong goal (`incentive_or_proxy_gap`):** Chasing short-term profit or the wrong number drains the safety margin needed for a sudden shock.

---

## 2. How to Explain Any Fix Without Fooling Yourself

Most explanations cheat. They only say a method *"improves results"* or *"is steadier."* Those words only repeat the outcome. They never explain the physical cause.

Every explanation in this course must answer five plain questions:

1. **What changed?** Name the exact move, measurement, or rule that changed.
2. **Why does that help?** Trace the direct physical cause. Never use empty result words.
3. **Which physical limit does it hit?** Name which of the six limits above is now respected.
4. **What is physically happening?** Describe the real material, heat, force, or signal moving in the machine.
5. **What test would prove this wrong?** Name the exact experiment that would break the claim.

---

## 3. Why Theory, Lab Models, and Plant Floors Disagree

- **Academic theory** proves exact rules for stability and limits, but often assumes clean test moves, known travel delays, and valves that never stick.
- **Software and learning labs** fit models to stored plant records, but those records often come from quiet closed-loop operation where the true plant direction is hidden.
- **Real plant floors** have hundreds of loops per operator, sticking valves, rare lab tests, sudden cleaning resets, and strict safety walls.

Closing this gap does **not** mean letting an opaque program move plant valves. It means checking the six physical limits on read-only plant data first, showing the plain cause, and letting human engineers decide.

---

## 4. Sixteen Physical Lessons Backed by Deterministic Tests

Every number below comes directly from running `python3 labs/run_all_labs.py --no-write` on a standard laptop CPU:

| # | Real Physical Problem | Physical Limit | What Actually Happened in the Test |
| --- | --- | --- | --- |
| 01 | Fitting a model from quiet closed-loop records | `sample_support` | Quiet records gave the wrong sign (`-0.4002`). Planned valve steps recovered the true gain (`2.10` at low level → `4.0969` at high level). |
| 02 | Controller keeps pushing after a valve hits 100% | `boundary_constraint` | Stopping the controller's memory at the valve wall cut overshoot `22.24 → 4.746` (`78.7%` less) and cut total error `253.9 → 72.8`. |
| 03 | Waiting for an upstream shock to hit the main vessel | `feedback_or_delay` | Measuring the incoming shock early and moving a fast inner valve cut peak error `0.349 → 0.0248` and total error `10.76 → 0.534` (`95.0%` less). |
| 04 | Safety controller wakes up too slowly during a pressure spike | `boundary_constraint` | Pinning the waiting safety controller to the real valve position cut handoff time `12.5s → 0.3s` and cut ceiling breaches `17.3s → 0.0s`. |
| 05 | Predicting across a long pipe when flow speed changes | `feedback_or_delay` | Exact delay cancellation cut error `21.85 → 11.71`, but a `35%` delay error caused `83.0%` overshoot. A slower delay-safe rule held `5.0%`. |
| 06 | Two controllers pulling on the same unit with a recycle pipe | `waiting_or_movement` | Wrong pairing drifted to `20.99` error vs `0.001` for right pairing. A `+15%` feed step grew into a `+40.37%` surge through the recycle pipe. |
| 07 | Adjusting a batch recipe after every noisy measurement | `feedback_or_delay` | Taking small weighted steps (`0.3` weight) cut drift error `3.855 → 0.545` with `4×` smaller recipe swings than full one-step correction (`0.129` vs `0.509`). |
| 08 | Cooling a cold room when electricity prices change by hour | `incentive_or_proxy_gap` | Cooling harder during cheap hours and coasting during expensive hours cut daily cost `\$7.752 → \$6.966` (`10.13%`) while holding `-20.5°C` to `-16.1°C`. |
| 09 | Cooling a self-heating chemical vessel | `boundary_constraint` | Heat grows faster than a weak cooler (`0.35` gain) or a late sensor (`1.4s` delay), causing a `+50.8°C` runaway. Fast cooling (`1.5` gain, `0.1s` delay) held `0.0°C`. |
| 10 | Four heater pipes where one pipe has thick crust inside | `boundary_constraint` | Balancing pipe wall heat (`1050°C` limit) instead of forcing equal outlet heat cut pipe spread `52.8°C → 14.5°C` and recovered `+35.04%` safe feed. |
| 11 | Running a furnace with a fast fuel and a slow fuel | `waiting_or_movement` | Letting the slow fuel carry steady load freed the fast fuel for shocks, cutting stuck-at-wall hours `36.5h → 5.75h` and final error `8.0°C → 0.336°C`. |
| 12 | Etch chamber drifting steadily between rare wafer checks | `information` | Tracking both offset and drift speed cut steady lag `+0.2623 → -0.0011` and lowered error `0.370 → 0.276`, with direct physical checks after cleaning. |
| 13 | Selling all stored grid power during high prices | `incentive_or_proxy_gap` | Selling down to empty dropped grid frequency to `58.98 Hz` (`2.0 MWh` short) during a generator trip. Holding a fixed reserve held `59.88 Hz` (`0.0 MWh` short). |
| 14 | Heating slowly but cooling nine times faster in a pressure vessel | `feedback_or_delay` | Scaling controller strength to match the `9:1` cooling-to-heating power ratio cut back-and-forth valve reversals from `9` down to `3`. |
| 15 | Dosing insulin while earlier doses are still active in the body | `information` | Counting active insulin already in the body cut low-blood-sugar time from `40 min → 0 min` (`68.8 → 96.4 mg/dL` minimum) under a `3.2×` sensitivity jump. |
| 16 | Steering a vehicle from slow speed up to highway speed | `waiting_or_movement` | Scaling steering angle down as speed rises held `0.00m` path error at `25 m/s`, where fixed steering swung `10.05m` off the path. |

---

## 5. How Control OS Applies These Rules Safely

1. **Read-Only Plant Connections:** Reads plant history files and telemetry feeds with zero ability to write setpoints or move valves.
2. **Same Math Online and Offline:** Every diagnostic check runs identically on the server and directly inside the browser.
3. **Append-Only Case Record:** Every investigation, revision, and shift-handover note is hashed and saved with who reviewed it and why.
4. **Human Authority:** The software flags physical limits and tests competing causes. Human engineers remain the sole decision makers.

---

## 6. What This Paper Does Not Claim

- These sixteen tests prove physical mechanisms in deterministic simulations. They do **not** claim live-plant results on any specific factory without a site-specific shadow study.
- Control OS never replaces a certified safety shutdown system.
- Every claim can be tested and disproved by running the stated disproof test on real plant records or changing the test code in `labs/`.
