# Why Automatic Control Systems Fail — Conference Slide Deck

**14-Slide Plain-Language Keynote**
*No prior control-engineering knowledge assumed. No jargon, no buzzwords, no analogies — only deep physical causes.*

---

## Slide 1 — The Core Question
- **Headline:** Why Automatic Control Systems Fail — And How Physical Limits Fix Them
- **Subhead:** 6 Physical Limits · 16 Repeatable Computer Tests · Read-Only Decision Support
- **Presenter Note:** Ask the room: why do automatic controllers in real factories still swing wildly, push against stops, and get switched off by operators? Because people adjust controller numbers before finding which physical limit is blocking the machine.

## Slide 2 — Why Classroom Math, Software Models, and Plant Floors Disagree
- **Classroom Math:** Proves exact rules, but often assumes clean test moves and valves that never stick.
- **Software Models:** Trained on quiet stored records where the controller already hid the machine's true direction.
- **Real Plant Floors:** Hundreds of controllers per operator, sticking valves, rare lab tests, and strict safety walls.
- **Presenter Note:** The fix is never handing real valves to a program nobody can inspect. Check the six physical limits on read-only plant records first, then let human engineers decide.

## Slide 3 — The Six Physical Limits
- 1. **Missing test movement** — quiet records hide how the machine moves on its own.
- 2. **Missing or late readings** — slow, rare, or drifting sensors hide what is happening right now.
- 3. **Hard physical stops** — a valve, cooler, or wall cannot move past 100%.
- 4. **Waiting and travel time** — heat, fluid, or signals arrive too late for pure reaction.
- 5. **Two moves pulling on the same machine** — shared pipes or return flow make controllers fight.
- 6. **Wrong goal** — chasing short-term money empties the safety margin needed for a sudden shock.
- **Presenter Note:** Every failure across all 16 lessons bottoms out in one of these six physical limits.

## Slide 4 — Five Plain "Why" Questions
- 1. What exact move, reading, or rule changed?
- 2. Why does that help physically? (No empty words like "improves results.")
- 3. Which of the six physical limits does it respect?
- 4. What real fluid, heat, force, or signal is moving or waiting?
- 5. What exact test would prove this explanation wrong?
- **Presenter Note:** If you cannot name an observation that would prove your explanation wrong, you do not understand the machine yet.

## Slide 5 — Limit 1: Missing Test Movement
- While an automatic controller is running, it pushes opposite to outside upsets.
- Fitting a model to quiet records gave the **wrong direction (`-0.40`)**.
- Making planned, independent valve steps recovered the true response (`+2.10` at low level → `+4.10` at high level).
- **Presenter Note:** Never fit a model or retune a controller until you verify independent valve movement in the records.

## Slide 6 — Limit 2: Missing or Late Readings
- **Chip chamber (Test 12):** Tracking both current offset and wear speed cut steady lag (`+0.262 → -0.001`), backed by direct physical checks right after cleaning.
- **Insulin dosing (Test 15):** Counting insulin already active in the body cut dangerously low blood-sugar time from `40` minutes down to `0` minutes.
- **Presenter Note:** Acting on a delayed or missing reading without accounting for what is already moving causes real harm.

## Slide 7 — Limit 3: Hard Physical Stops
- **Valve stop (Test 02):** Stopping controller memory at 100% open cut surges past target by `78.7%` (`22.24 → 4.75`).
- **Safety takeover (Test 04):** Keeping the waiting safety controller pinned to the real valve position cut takeover time `12.5s → 0.3s` (`0.0s` above the safe ceiling).
- **Fired heater (Test 10):** Balancing pipe wall heat cut wall spread `52.8°C → 14.5°C` and recovered `+35.0%` safe feed.
- **Presenter Note:** Once a valve hits its mechanical stop, any extra memory the controller piles up turns into a delayed surge.

## Slide 8 — Limit 4: Waiting and Travel Time
- **Early measurement (Test 03):** Measuring an incoming shock early and moving a fast inner valve cut total error by `95.0%` (`10.76 → 0.53`).
- **Long pipe delay (Test 05):** Exact delay cancellation cut error `21.85 → 11.71`, but a `35%` flow slowdown caused `83%` swings. A slower delay-safe rule held `5%`.
- **Unequal power (Test 14):** Matching a `9:1` cooling-to-heating power ratio cut back-and-forth valve reversals from `9` down to `3`.
- **Presenter Note:** You cannot beat travel delay by pushing harder after the error arrives. Measure earlier or slow down to match the true delay.

## Slide 9 — Limit 5: Two Moves Pulling on the Same Machine
- **Shared unit & return pipe (Test 06):** Wrong valve pairing drifted to `20.99` error vs `0.001` for right pairing; a `+15%` feed increase grew into a `+40.4%` surge through the return pipe.
- **Fast and slow fuels (Test 11):** Letting slow fuel carry steady heating load cut fast-fuel wall time `36.5h → 5.75h` and final error `8.0°C → 0.34°C`.
- **High-speed steering (Test 16):** Scaling steering angle down as speed rises held `0.00` meters path error at `25 m/s` where fixed steering swung `10.05` meters off path.
- **Presenter Note:** Pair valves cleanly and let slow parts carry steady load so fast parts stay ready for shocks.

## Slide 10 — Limit 6: Wrong Goal
- **Cold room pricing (Test 08):** Cooling harder during cheap electricity hours cut daily power cost `10.1%` (`$7.75 → $6.97`) while staying inside safe temperature walls.
- **Grid storage (Test 13):** Selling stored power down to empty let grid speed drop from `60` to `58.98` cycles/sec during a generator shutdown. Holding a fixed reserve held `59.88` (`0.0` short).
- **Presenter Note:** If your goal scores only short-term money, the controller will empty the exact reserve needed to survive a sudden breakdown.

## Slide 11 — All Sixteen Tests Run in Under Three Seconds
- Every number in this talk reproduces cleanly with `python3 labs/run_all_labs.py --no-write`.
- Zero invented numbers. Zero black-box claims.
- **Presenter Note:** Pause here so attendees can inspect the measured error reductions across all sixteen computer tests.

## Slide 12 — How Control OS Works Safely
- **Read-Only Plant Connections:** Reads plant files and live readings with zero ability to change targets or move valves.
- **Same Checks Everywhere:** Runs the exact same physics checks on the server and directly inside the browser.
- **Permanent Review Trail:** Every case and shift-handover note is saved with a digital fingerprint for human review.
- **Presenter Note:** Trace left to right showing that human engineers stay in charge of every real valve decision.

## Slide 13 — Safety Boundaries Checked Before Every Release
- Automated checks prove zero plant-write or valve-command routes exist anywhere in the system.
- Every browser check matches the server physics engine identically so offline reviews stay trustworthy.
- Every writeup and slide is screened automatically to keep jargon, buzzwords, and empty claims out.
- **Presenter Note:** Read-only safety and plain language are enforced by automated checks on every change, not just promised on slides.

## Slide 14 — Test Every Claim Yourself
- Every lesson names the exact observation that would prove its explanation wrong.
- Try the live sliders on `/projects`, read the plain-language paper on `/whitepaper`, or test yourself on `/assessment`.
- **Presenter Note:** Open the floor for questions and invite attendees to run the live sliders and disproof tests themselves.
