# Control Engineering from First Principles: Plain-Language Course Handbook

**Source of Truth:** Compiled directly from the sixteen canonical first-principles lessons in `docs/lessons/`.
**Prior Knowledge Assumed:** None. Every idea uses plain everyday words before any specialized name appears.
**Evidence Basis:** Every measured result below matches the local Python simulations in `labs/` (`data/exports/lab-verification-results.json`).

---

## Every Automatic Machine Repeats Three Steps — And Fails When a Physical Limit Blocks Them

Every physical machine changes over time.
A heater warms a tank, a valve feeds a pipe, a battery charges a grid, and a steering wheel turns a car.
Control engineering asks one practical question: **how do we steer a moving physical system safely to a goal when the outside world keeps pushing it off course?**

Whenever a machine swings wildly, wastes energy, or crosses a safety limit, the cause is rarely mysterious.
Across twenty industrial domains, every failure traces back to **six basic physical limits**.

---

## Six Physical Limits Explain Every Control Failure Across Twenty Industrial Domains

1. **Missing Test Movement:** Quiet everyday logs hide how a machine responds when you move a valve on your own.
2. **Missing or Late Readings:** Slow lab checks, noisy gauges, or drifting estimates leave blind gaps while the machine keeps moving.
3. **Hard Physical Stops:** Valves stop at 0% or 100%, metal walls have heat ceilings, and backup rules cannot wait to unwind drifted memory.
4. **Waiting and Travel Time:** Fluid, heat, and sensor readings take real seconds or minutes to travel down a pipe before reaction starts.
5. **Two Moves Pulling Together:** Shared pipes, return loops, and rising vehicle speed couple independent actions into one growing wave.
6. **Wrong Short-Term Goal:** Holding one fixed target wastes energy, while chasing peak prices empties emergency reserves before an outage.

---

## Sixteen Physical Mechanisms Compiled From Canonical Lessons

### Unit 01: Quiet Operating Records Show the Backwards Direction Until You Make Planned Valve Steps
- **Core Limit:** Missing test movement.
- **Plain Principle:** While an automatic controller is running, it opens the inlet valve whenever water level drops and closes it whenever level rises. Because the controller pushes opposite to outside upsets, quiet everyday logs record the controller's reaction rather than how the tank moves on its own.
- **Measured Proof:** Quiet automatic tank logs produced a backwards sensitivity of `-0.40` instead of the true `+2.00`. Planned multi-level valve steps recovered the real response: `+2.10` at low water level and `+4.10` at high water level.
- **Disproof Test:** Make small, planned independent valve steps at two different water levels. If the measured slope still comes out negative, check the valve wiring or reverse-acting hardware.
- **Canonical Source:** `docs/lessons/01-quiet-records-hide-how-machines-move.md`

### Unit 02: Ignoring a 100% Valve Stop Piles Up Hidden Memory That Causes Delayed Surges
- **Core Limit:** Hard physical stops.
- **Plain Principle:** A controller keeps a running sum of past target error so small steady gaps eventually disappear. When supply pressure drops, the valve opens all the way to 100% and cannot open further, yet an unclamped controller keeps adding error into its running memory.
- **Measured Proof:** Clamping controller memory at the 100% valve wall cut surges past target by `78.7%` (`22.24` down to `4.75`) and cut total error from `253.9` down to `72.8`.
- **Disproof Test:** Freeze or bleed off controller memory the moment the valve hits 100% open. If the surge after supply returns does not drop sharply, look for a sticking valve stem or a slow sensor.
- **Canonical Source:** `docs/lessons/02-stopping-hidden-memory-at-valve-walls.md`

### Unit 03: Measuring Incoming Shocks Early Beats Waiting for Error to Reach the Main Tank
- **Core Limit:** Waiting and travel time.
- **Plain Principle:** A slow main tank takes time to fill or drain. If a single controller waits until the main tank level visibly drifts before moving the valve, the incoming shock has already pushed the tank far off target.
- **Measured Proof:** Measuring incoming demand early with a fast inner flow loop cut peak error from `0.349` to `0.025`. Total vessel error dropped by `95.0%` (`10.76` down to `0.53`).
- **Disproof Test:** Turn off the early demand sensor while keeping the fast inner valve on. If total vessel error stays near `0.53`, the incoming demand was not the main cause of the swings.
- **Canonical Source:** `docs/lessons/03-blocking-shocks-before-they-arrive.md`

### Unit 04: Keeping a Waiting Safety Controller Pinned to the Live Valve Cuts Takeover Delay From Seconds to Fractions
- **Core Limit:** Hard physical stops.
- **Plain Principle:** A vessel uses a normal flow controller most of the day and a backup pressure-safety controller only during high-pressure spikes. While the backup sits idle, its internal memory can drift far away from where the real valve sits.
- **Measured Proof:** Pinning the waiting safety controller to the live valve cut takeover time from `12.5` seconds to `0.3` seconds. Time above the `80.0` safety ceiling dropped from `17.3` seconds to `0.0` seconds (peak `75.99` vs `95.19`).
- **Disproof Test:** Pin the idle safety controller's memory directly to the measured valve position. If takeover during a pressure spike still takes more than a second, check for a slow valve or sticky selector switch.
- **Canonical Source:** `docs/lessons/04-safe-emergency-takeovers-without-delay.md`

### Unit 05: Pipe Travel-Time Predictors Swing Wildly Whenever Plant Flow Slows Down
- **Core Limit:** Waiting and travel time.
- **Plain Principle:** A delay predictor forecasts when today's valve move will reach the far end of a long pipe so the controller stops pushing twice. When plant flow slows by 35%, the real fluid takes 35% longer to arrive, so the forecast arrives early and fights the real fluid.
- **Measured Proof:** With an exact travel-time model, total error dropped from `21.85` to `11.71`. Under an unmodeled `35%` flow slowdown, the predictor spiked error to `32.15` and `83.0%` swings, while a slower delay-safe rule stayed calm at `5.0%`.
- **Disproof Test:** Update the predicted travel time directly from live flow speed or switch to a slower delay-safe rule. If the swings do not calm down, check for valve sticking rather than travel delay.
- **Canonical Source:** `docs/lessons/05-why-delay-predictors-break-when-flow-slows.md`

### Unit 06: Wrong Valve Pairing Makes Two Controllers Fight While Return Pipes Multiply Small Bumps
- **Core Limit:** Two moves pulling together.
- **Plain Principle:** In many industrial units, opening valve one shifts both reading one and reading two. If each controller is paired with the weaker valve, both loops pull in opposite directions until the unit diverges. Meanwhile, a return pipe feeds part of every outlet bump right back into the inlet.
- **Measured Proof:** Wrong valve pairing drifted to `20.99` final error, while matched pairing settled cleanly to `0.001`. A `+15%` fresh feed increase grew into a `+40.4%` circulating surge through the return pipe.
- **Disproof Test:** Swap the two valve-to-sensor pairs so each loop drives the reading it moves most strongly. If the unit still diverges, check for an uncontrolled recycle loop building up flow.
- **Canonical Source:** `docs/lessons/06-matched-valve-pairing-and-recycle-waves.md`

### Unit 07: Adjusting 100% of Every Noisy Lab Check Makes Consecutive Batches Worse, Not Calmer
- **Core Limit:** Missing or late readings.
- **Plain Principle:** Between runs, a chamber slowly wears while each lab measurement carries random sensor noise. Doing nothing lets the chamber drift far off target, yet correcting 100% of every lab reading treats random noise as real wear and jerks the recipe back and forth.
- **Measured Proof:** No updates drifted to `3.85` average error and `100%` single-run updates gave `0.64` error with large recipe swings (`0.51`). Blended `0.3` updates cut average error to `0.55` with `3.9` times calmer recipe moves (`0.13`).
- **Disproof Test:** Compare `0.3` blended updates against `1.0` full updates over thirty runs. If `1.0` updates yield lower error and calmer moves, measurement noise is near zero and wear is jumping abruptly.
- **Canonical Source:** `docs/lessons/07-calm-weighted-steps-beat-noise-chasing.md`

### Unit 08: Holding One Fixed Temperature Wastes Money When Electricity Prices Change Every Hour
- **Core Limit:** Wrong short-term goal.
- **Plain Principle:** A standard controller holds a cold room at one fixed temperature all day long. That fixed target forces compressors to run hard during expensive afternoon peak hours even though the room stays safely cold across a wide temperature band.
- **Measured Proof:** Price-aware cooling cut daily electricity cost by `10.1%` (`$7.75` down to `$6.97`) while keeping room temperature strictly inside `-20.5°C` to `-16.1°C`.
- **Disproof Test:** Test price-aware pre-cooling on a flat-price tariff day. If the planner still swings compressor power when electricity prices never change, the cost rule is misconfigured.
- **Canonical Source:** `docs/lessons/08-pre-cooling-during-cheap-power-hours.md`

### Unit 09: A Self-Heating Chemical Reactor Runs Away Whenever Cooling Reacts Slower Than Heat Release
- **Core Limit:** Hard physical stops.
- **Plain Principle:** Some chemical reactions release more heat as they get hotter. If an operator slows down the cooling controller to avoid valve chatter, or if a sensor lags behind, heat grows faster than cooling can remove it and temperature runs away.
- **Measured Proof:** Weak cooling (`0.35` strength) caused a `+50.16°C` thermal runaway, and a `1.4` second sensor delay broke strong cooling back into runaway. Fast, strong cooling (`1.5` strength, `0.1` second wait) held `0.0°C` error.
- **Disproof Test:** Check the ratio between the reaction's self-heating rate and the sensor wait time. If slowing cooling gain below the runaway rate still holds temperature flat, the vessel is self-cooling rather than self-heating.
- **Canonical Source:** `docs/lessons/09-why-self-heating-reactors-cannot-run-slowly.md`

### Unit 10: Balancing Outlet Gas Temperatures Overheats a Crusted Furnace Pipe and Caps Plant Feed
- **Core Limit:** Hard physical stops.
- **Plain Principle:** Refinery heaters split feed across four parallel pipes inside one firebox. Over months, carbon crust builds inside one pipe, trapping heat in its metal wall. Forcing all four outlet gas temperatures to match pushes the crusted pipe straight into its `1050°C` metal limit and caps the whole furnace.
- **Measured Proof:** Equalizing outlet gas left a `52.8°C` wall-temperature spread and capped feed at `158.2`. Balancing metal-wall headroom collapsed wall spread to `14.5°C` and raised safe feed to `213.6` (`+35.0%`).
- **Disproof Test:** Shift feed toward the hottest metal wall while watching all four tube-metal sensors. If wall spread does not shrink, check whether firebox burners are aimed unevenly rather than internal pipe crust.
- **Canonical Source:** `docs/lessons/10-balancing-true-wall-heat-in-fired-heaters.md`

### Unit 11: Letting Slow Base Fuel Carry Steady Load Keeps Fast Fuel Off Its Stops for Sudden Shocks
- **Core Limit:** Missing test movement.
- **Plain Principle:** A blast furnace uses fast coal injection for quick heat fixes and slow coke changes that take hours to reach the hearth. Relying on fast coal alone pins coal at its maximum stop for hours, leaving zero spare range when the next cold shock arrives.
- **Measured Proof:** Using fast coal alone pinned it at its stop for `36.5` hours and left `8.0°C` hearth error. Slow coke handoff cut pinned time to `5.75` hours, final error to `0.34°C`, and second-upset error from `137.0` down to `12.1`.
- **Disproof Test:** Track how many hours per week fast coal sits above `90%` or below `10%`. If slow coke handoff does not bring coal back near center, check whether coke feed is itself pinned at a limit.
- **Canonical Source:** `docs/lessons/11-keeping-fast-fuels-centered-with-slow-base-load.md`

### Unit 12: Single-Average Trackers Always Trail Behind Steady Chamber Wear Until You Track Wear Slope
- **Core Limit:** Missing or late readings.
- **Plain Principle:** Chip etch chambers process wafers in seconds while inspection tools measure them an hour later. As chamber walls wear steadily after every wafer, a single-average tracker always lags behind because it only looks at past errors and never projects the wear slope forward.
- **Measured Proof:** Under steady chamber wear, single-average tracking retained a permanent `+0.262` mean lag and `0.370` average error. Dual offset-and-slope tracking cut mean lag to `-0.001` and average error to `0.276`.
- **Disproof Test:** Measure average wafer error across fifty consecutive wafers between cleanings. If dual slope tracking still shows a steady one-sided bias, check for a step jump from a maintenance reset or gas change.
- **Canonical Source:** `docs/lessons/12-tracking-both-offset-and-wear-slope-in-chip-fabs.md`

### Unit 13: Selling Every Spare Megawatt-Hour at Peak Prices Empties the Grid Reserve Before a Generator Trips
- **Core Limit:** Wrong short-term goal.
- **Plain Principle:** Grid batteries earn money by charging during cheap hours and selling during high-price peaks. If the planner scores only short-term revenue, it sells the battery down to empty right before a power plant trips offline, leaving zero energy to hold grid frequency up.
- **Measured Proof:** Pure price chasing suffered a `2.0 MWh` shortfall and dropped grid frequency to `58.98 Hz`, tripping safety breakers. Holding a `25%` reserve arrested the same outage at `59.88 Hz` with `0.0` shortfall.
- **Disproof Test:** Simulate a sudden generator shutdown right after peak-price hours. If frequency still trips below safe limits with a `25%` reserve held, the battery inverter power rating — not stored energy — is the bottleneck.
- **Canonical Source:** `docs/lessons/13-holding-emergency-battery-reserves-during-price-chasing.md`

### Unit 14: Using One Fixed Controller Strength on Slow Heaters and 9x Faster Cooling Spray Causes Hammering
- **Core Limit:** Hard physical stops.
- **Plain Principle:** In a nuclear pressurizer, cold water spray drops pressure nine times faster than electric heaters raise it. Using one symmetric rule for both sides makes the spray plunge pressure too far, forcing heaters back on in repeated back-and-forth reversals.
- **Measured Proof:** One fixed rule triggered `9` heater-spray reversals and a `0.597 bar` pressure undershoot. Scaling controller strength to match the `9:1` power ratio cut reversals from `9` down to `3`.
- **Disproof Test:** Check valve reversal counts before and after scaling spray gain down by nine. If heaters and spray still fight back and forth, check for a deadband gap or sticky spray valve.
- **Canonical Source:** `docs/lessons/14-matching-unequal-heating-and-cooling-power.md`

### Unit 15: Ignoring Active Medicine Already Absorbing in the Body Causes Dangerous Blood-Sugar Crashes
- **Core Limit:** Missing or late readings.
- **Plain Principle:** Injected insulin takes time to absorb and cannot be pulled back out of the body once given. If a controller reacts to a temporary post-meal glucose spike without counting insulin already active from earlier doses, stacked doses crash blood sugar later.
- **Measured Proof:** A naive controller stacked `40.5` units and crashed glucose to `68.76 mg/dL` with `40.0` minutes of dangerously low sugar. Counting active insulin cut total dose to `22.1` units and held `96.35 mg/dL` (`0.0` minutes low).
- **Disproof Test:** Track pending active insulin across meals for a sensitive patient model. If low-sugar dips still appear, check whether meal size or insulin absorption time is underestimated.
- **Canonical Source:** `docs/lessons/15-counting-pending-insulin-before-adding-more.md`

### Unit 16: Fixed Steering Gains That Track Smoothly in a Parking Lot Swing Violently Off Highway Lanes
- **Core Limit:** Two moves pulling together.
- **Plain Principle:** Turning a steering wheel by a fixed angle shifts a car sideways much faster at highway speed than at parking-lot speed because forward velocity multiplies every steering move. A fixed steering rule tuned at `5 m/s` becomes violently unstable at `25 m/s`.
- **Measured Proof:** Fixed steering tracked at `5 m/s` (`0.0025 m` error) but diverged violently at `25 m/s` (`10.05 m` off path). Speed-scaled steering held `0.0002 m` at `5 m/s` and `0.00 m` at `25 m/s`.
- **Disproof Test:** Test the same lane step at `5 m/s` and `25 m/s`. If path swings still grow with speed under speed-scaled steering, check for steering-motor delay or tire slip.
- **Canonical Source:** `docs/lessons/16-scaling-steering-strength-with-forward-speed.md`

---

## Verify Every Physical Claim Live With Sliders, Diagnostic Exams, and Read-Only Tools

1. **Read one canonical lesson at a time** in `docs/lessons/` or on `/learn` and trace the five plain why questions.
2. **Test the physics live** using the interactive sliders on `/projects` or run `python3 labs/run_all_labs.py --no-write` locally.
3. **Check your judgment** on eight unseen plant cases on `/assessment`.
4. **Inspect the read-only software** on `/platform` and `/studio` — every check reads plant records with zero valve-write commands.
