# Why Control Systems Fail — Conference Slide Deck

**Plain-Language, First-Principles Keynote (14 Slides)**
*No jargon. No clichés. No analogies. Deep physical causes only.*

---

## Slide 1 — The Core Question
- **Headline:** Why Control Systems Fail — And How Physical Limits Fix Them
- **Subhead:** 6 Physical Limits · 16 Verified Tests · Read-Only Decision Support
- **Presenter Note:** Ask the room: why do plant loops still swing, stick, and get put in manual after 70 years of control math? Because people adjust controller numbers before finding which physical limit is blocking the machine.

## Slide 2 — Why Theory, Lab Models, and Plant Floors Disagree
- **Theory:** Exact stability rules, but often assumes clean test moves and valves that never stick.
- **Lab Models:** Fit to quiet stored records where feedback hides the true plant direction.
- **Plant Floors:** Hundreds of loops per operator, sticking valves, rare lab checks, and strict safety ceilings.
- **Presenter Note:** The fix is not handing valve control to an opaque program. The fix is checking the six physical limits on read-only plant data first.

## Slide 3 — The Six Physical Limits
- 1. Missing test movement (`sample_support`)
- 2. Missing or late readings (`information`)
- 3. Hard physical stops (`boundary_constraint`)
- 4. Waiting and travel time (`feedback_or_delay`)
- 5. Two moves pulling on the same plant (`waiting_or_movement`)
- 6. Wrong goal (`incentive_or_proxy_gap`)
- **Presenter Note:** Every failure across all 16 units bottoms out in one of these six physical limits.

## Slide 4 — Five Plain "Why" Questions
- 1. What changed?
- 2. Why does that help physically? (No empty words like "improves results.")
- 3. Which of the six physical limits does it respect?
- 4. What real material, heat, force, or signal is moving?
- 5. What exact test would prove this explanation wrong?
- **Presenter Note:** If you cannot name a test that would prove your explanation wrong, you do not understand the loop yet.

## Slide 5 — Limit 1: Missing Test Movement
- In closed loop, the controller pushes opposite to outside upsets.
- Fitting a model to quiet records gave the **wrong sign (`-0.40`)**.
- Planned valve steps recovered the real gain (`+2.10` at low level → `+4.10` at high level).
- **Presenter Note:** Never fit a model or retune a loop until you verify that the valve actually moved independently in the data.

## Slide 6 — Limit 2: Missing or Late Readings
- **Chip chamber (Lab 12):** Tracking both offset and drift speed cut steady lag (`+0.262 → -0.001`), backed by direct physical checks after cleaning.
- **Insulin dosing (Lab 15):** Counting active insulin already in the body cut low-blood-sugar time from `40 min → 0 min` (`96.4 mg/dL` minimum).
- **Presenter Note:** In both machines, acting without accounting for hidden state or drift causes damage.

## Slide 7 — Limit 3: Hard Physical Stops
- **Valve stop (Lab 02):** Stopping controller memory at 100% valve open cut overshoot `78.7%` (`22.24 → 4.75`).
- **Safety override (Lab 04):** Pinning the waiting safety controller to the real valve position cut handoff time `12.5s → 0.3s` (`0.0s` ceiling breach).
- **Self-heating vessel (Lab 09) & Fired heater (Lab 10):** Balancing pipe wall heat cut spread `52.8°C → 14.5°C` and recovered `+35.0%` safe feed.
- **Presenter Note:** A controller that forgets its actuator hit a wall keeps building memory that explodes later.

## Slide 8 — Limit 4: Waiting and Travel Time
- **Early measurement (Lab 03):** Measuring an upstream shock early and moving a fast inner valve cut total error by `95.0%` (`10.76 → 0.53`).
- **Long pipe delay (Lab 05):** Exact delay cancellation cut error `21.85 → 11.71`, but a `35%` delay error caused `83%` overshoot. A slower delay-safe rule held `5%`.
- **Unequal heating/cooling (Lab 14):** Matching the `9:1` cooling-to-heating power ratio cut back-and-forth valve reversals `9 → 3`.
- **Presenter Note:** You cannot beat travel delay by pushing feedback harder. Measure earlier or slow down to match the true delay.

## Slide 9 — Limit 5: Two Moves Pulling on the Same Plant
- **Coupled unit & recycle pipe (Lab 06):** Wrong pairing drifted to `20.99` error vs `0.001` for right pairing; a `+15%` feed step grew `+40.4%` in recycle.
- **Fast and slow fuels (Lab 11):** Letting slow fuel carry steady load cut fast-fuel wall time `36.5h → 5.75h` and final error `8.0°C → 0.34°C`.
- **High-speed steering (Lab 16):** Scaling steering angle down as speed rises held `0.00m` error at `25 m/s` where fixed steering drifted `10.05m`.
- **Presenter Note:** When two parts share the same plant, pair them cleanly and give fast parts room to breathe.

## Slide 10 — Limit 6: Wrong Goal
- **Cold room pricing (Lab 08):** Cooling harder during cheap hours cut daily power cost `10.1%` (`$7.75 → $6.97`) while staying inside safe temperature limits.
- **Grid storage (Lab 13):** Selling power down to empty dropped frequency to `58.98 Hz` during a generator trip. Holding a fixed reserve held `59.88 Hz` (`0.0 MWh` short).
- **Presenter Note:** If your goal only rewards short-term money, the controller will empty the exact reserve needed to survive a shock.

## Slide 11 — All Sixteen Tests Run on a Laptop CPU
- Every number in this talk reproduces in under 3 seconds with `python3 labs/run_all_labs.py --no-write`.
- Zero invented numbers. Zero black-box claims.

## Slide 12 — Control OS: Read-Only From Plant Data to Shift Handover
- **Read-Only Ingest:** Reads files and telemetry feeds with zero plant write paths.
- **Same Math Everywhere:** Runs identically on the server and offline in the browser.
- **Saved Record:** Every case, check, and shift-handover brief is hashed and logged for human review.

## Slide 13 — Built for Real Plant Scrutiny
- **514** backend tests + automated check proving zero plant-write routes exist.
- **165** frontend tests + automated check proving zero buzzwords or hidden review claims.
- **4** end-to-end browser test suites + container verification.

## Slide 14 — Test Every Claim Yourself
- Every unit states the exact test that would prove it wrong.
- Explore: `/learn` (16 units) · `/projects` (live playground & 16 tests) · `/whitepaper` · `/assessment` · `/studio`.
