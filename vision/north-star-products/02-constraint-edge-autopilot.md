# Product 02: Safety Limit Shield

**Core Goal:** Keep refineries, reactors, fusion coils, medical pumps, and vehicles close to profitable limits without crossing physical failure walls.
**Physical Limits Covered:** Hard equipment boundaries, delayed feedback, and sparse measurements.
**Course Units:** Units 4, 9, 10, 14, and 15 (Volumes 4, 7, 10 to 12, and 18 to 20).
**Research Anchors:** Ames (2019, safety-barrier filters), Degrave (2022, fusion coil safety), Åström (2000, minimum speed for unstable plants), Skogestad (2004, active-limit margin).

---

## 1. Why Plants Lose Money or Trip Near Physical Walls

Industrial plants earn the most profit right beside a hard physical wall.
Examples include furnace tube-metal temperature, compressor surge margin, wellbore pressure, and fusion plasma shape.
Crossing that wall causes a shutdown, equipment damage, or human harm.

Many older plants stay far back from the wall to feel safe.
For example, equalizing furnace outlet gas temperatures leaves one fouled tube pass running hotter than the rest.
Other plants suffer delayed safety takeovers when an idle backup loop builds up hidden memory.
When heating and cooling equipment have unequal strength, symmetric rules make them fight each other.
Finally, learned or model-based planners often lack a verified runtime wall check.

## Three Physical Mechanisms Keep Equipment Near Limits Without Crossing Them

1. **Unstable-Plant Speed Screener (Layer A):**
   Flags unstable equipment where slow action causes runaway, such as heat-producing chemical reactors or balancing robots.
   Lab 09 shows that lowering corrective gain below the plant's runaway speed triggers a 50.16 C temperature spike.
   The screener checks the product of runaway rate and sensor delay before any rule changes.

2. **True Limiting-Wall Balancer (Layer B):**
   Replaces indirect averages with direct balancing against the hottest tube wall.
   Lab 10 shows this raises safe furnace feed by 35.0% while cutting wall-temperature spread from 52.8 C to 14.5 C.
   For unequal heating and cooling valves, Lab 14 scales each side to its true strength and cuts heater-spray reversals from 9 down to 3.

3. **Runtime Safety Wall Filter (Layer C):**
   - **Minimal-Intervention Safety Filter:** Wraps any planner or learned rule and bends commands only when a physical wall is approached.
   - **Idle-Loop Tracking Gate:** Keeps the backup safety rule synced to the live valve position so it never winds up.
   - Lab 04 shows this cuts takeover delay from 12.5 seconds to 0.3 seconds with zero seconds of limit breach.
   - **Pending-Dose Risk Guard:** Counts medicine already injected and waiting to absorb, preventing low-side crashes.
   - Lab 15 cuts dangerous low blood sugar from 40 minutes down to 0 minutes.

## 3. Disproof Test

A safe deployment must show zero uncommanded wall breaches during simulated and live-monitored upsets.
At the same time, it must shrink wasted safety margin without causing valve chatter.
If safety margin shrinks only by raising wall violations or wear, the shield fails the test.
