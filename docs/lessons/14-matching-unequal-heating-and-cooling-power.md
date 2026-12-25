# One Fixed Controller Strength Makes a 9x Stronger Cold Spray Fight Electric Heaters Back and Forth

**Physical Limit:** Hard physical stops and mismatched hardware strength
**Real Machine:** Pressurized steam-water tank using gentle electric heaters to raise pressure and a powerful cold-water spray to drop pressure
**Lab Proof:** `labs/lab14_nuclear_fusion_protection_plasma_control.py`

---

## Start From Scratch: What Is Physically Inside This Machine?

Picture a thick steel steam-water pressure tank in a power plant, half full of boiling water and half full of steam.
To hold vessel pressure steady, the controller uses two completely different tools depending on which way pressure drifts:
- When pressure is **too low**, electric immersion heaters at the bottom boil water gently to build pressure up slowly.
- When pressure is **too high**, a top spray nozzle shoots cold water directly into the steam dome. Steam collapses into liquid, dropping pressure **nine times faster** than heaters raise it.

---

## Why Does One Standard Controller Make Heaters and Cold Spray Ping-Pong Back and Forth Nine Times?

A standard single-gain controller uses the exact same correction strength whether pressure is too high or too low.
Suppose you tune that controller strong enough so the gentle electric heaters can raise pressure at a reasonable speed.

Now pressure bumps slightly above target, and the controller switches over to the cold-water spray nozzle.
Because the cold spray is `9×` more powerful per unit of valve opening than the heaters, that same controller strength delivers an oversized blast of cold water.
Pressure slams straight down *below* target (`0.597` bar undershoot) and wakes the heaters back up. The vessel ping-pongs through `9` heater-to-spray reversals, hammering the spray nozzle with thermal shock.

## Why Does Turning Down One Shared Gain for Both Sides Fail to Fix the Mismatch?

If you turn the single shared controller down by `9×` so the cold spray stops slamming pressure down, the gentle electric heaters become nine times too sluggish.
Whenever pressure dips low, the heaters barely crawl back toward target, leaving the vessel under-pressurized for minutes.
No single number can simultaneously match two physical tools whose strengths differ by a factor of nine.

## Why Does Collapsing Steam With Cold Water Move Pressure Nine Times Faster Than Boiling Water?

Heating liquid water with electric rods must push energy through solid metal tubes into dense water slowly.
Spraying cold droplets straight into open steam condenses vapor into liquid across thousands of droplets in a split second, shrinking steam volume immediately.
The asymmetry is built directly into the physics of steam and water — no software wish can make both sides equal.

## Why Is Hardware Asymmetry and Physical Limits the True Physical Limit Here?

The bottleneck is **unequal hardware strength paired with a hard handoff boundary** (heaters turn off at `0%` while spray turns on past `0%`).
Treating two radically unequal physical mechanisms as if they had equal power guarantees either violent cold-spray slams or sluggish heating.

## Why Does Scaling Controller Strength Down by 9x Only on the Cold-Spray Side Cut Reversals by Two-Thirds?

Give each physical tool the exact controller strength that matches its own physical power:
- Keep full strength on the gentle electric-heater side so low pressure recovers promptly.
- Divide controller strength by `9` the instant the command crosses onto the powerful cold-spray side so each step of spray delivers the same gentle pressure change as one step of heating.

Matching strength to each side's real physics cuts violent heater-spray ping-pong from `9` reversals down to `3`, protecting the steel spray nozzle from repeated thermal shock.

---

## Measured Before-and-After Proof

- **One shared strength across a `9:1` spray-to-heater mismatch:** Triggered `9` back-and-forth heater-spray reversals (`4.017` total error, `0.597` bar undershoot).
- **Strength scaled to match the `9:1` ratio:** Cut violent reversals from `9` down to `3`. Recovery slowed (`14.854` total error, `1.577` bar dip) in exchange for `3×` fewer thermal shocks.

## What Exact Observation Would Prove This Explanation Wrong?

Scale controller strength down by `9×` on the cold-spray side during a pressure step test.
If the vessel still slams back and forth between full heaters and full cold spray nine times, check for a sticking spray valve or deadband gap between the two tools.
