# Product 03: Economic Dispatch Twin

**Core Goal:** Replace fixed targets with real-dollar, energy-aware planning that blends physical balance equations with verified operating history.
**Physical Limits Covered:** Proxy-goal gaps, delayed feedback, and movement or waiting limits.
**Course Units:** Units 5, 8, 13, and 16 (Volumes 5, 8, 9, 13, 17, and 20).
**Research Anchors:** Beal and Hedengren (2018, physical modeling), Ellis and Christofides (2014/2016, economic planning with move limits), Coulson and Dörfler (2019, data-driven planning), Qin and Badgwell (2003, industrial planners).

---

## 1. Why Holding a Fixed Target Wastes Energy and Money

Standard plant controllers hold a fixed temperature, level, or pressure all day long.
That fixed target ignores shifting electricity prices, solar swings, and equipment wear.
As a result, plants leave more than 10% of daily energy savings on the table.

Chasing price price trading alone creates a different failure.
If a grid battery sells every spare kilowatt-hour for peak prices, it sits empty when a generator trips.
Meanwhile, fixed-delay predictors fail when flow rate slows down and pipe travel time grows longer.
Linear step-response models also drift as heat exchangers foul over time.

## Three Physical Mechanisms Capture Hourly Price Savings Without Emptying Reserves

1. **Physics and Data Hybrid Model (Layer A):**
   Uses mass and energy balance equations whenever the physical laws are known.
   Fuses slow laboratory tests with fast live sensors to estimate hidden states.
   Switches to regularized operating-history planning only when the plant data carries enough deliberate movement to separate cause from noise.

2. **Flow-Aware Travel-Delay Estimator (Layer A):**
   Updates pipe and conveyor travel delay as flow rate or belt speed changes.
   Lab 05 shows that an unmodeled 35% delay shift causes a fixed-delay predictor to oscillate and spike error from 11.71 to 32.15.
   Adjusting delay with live flow prevents that breakdown.

3. **Rate-Limited Economic Planning and Steering Allocation (Layer B):**
   - Pre-cools cold storage during cheap power hours while staying strictly inside safe temperature limits.
   - Lab 08 cuts daily electricity cost by 10.1% while keeping storage temperature between -20.5 C and -16.1 C.
   - Holds a 25% battery charge reserve for sudden grid drops.
   - Lab 13 arrests a sudden generator trip at 59.88 Hz with zero energy shortfall, compared to a 58.98 Hz blackout trip without reserves.
   - Caps step-to-step command speed to protect valves and compressors from mechanical wear.
   - Scales vehicle steering gain by forward speed so lane keeping stays calm from 5 m/s to 25 m/s (Lab 16).

## 3. Disproof Test

The planner must cut energy or operating cost by 8% to 10% compared to holding fixed targets.
It must achieve those savings while keeping valve travel wear bounded and logging zero reserve-shortfall trips.
If savings disappear once move limits or safety reserves are turned on, the dispatch plan fails.
