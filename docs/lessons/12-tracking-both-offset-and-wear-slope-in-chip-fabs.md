# Tracking Only Current Position Leaves a Permanent Lag Behind Steady Chip-Chamber Wear

**Physical Limit:** Missing or late readings
**Real Machine:** Semiconductor wafer etch chamber whose etch rate drifts steadily by `+0.08` every wafer between rare lab inspections
**Lab Proof:** `labs/lab12_semiconductor_virtual_metrology_r2r.py`

---

## Start From Scratch: What Is Physically Inside This Machine?

Picture a cleanroom machine that etches microscopic circuits onto silicon wafers one wafer at a time.
With every single wafer processed, microscopic residue coats the chamber walls and shifts the etch rate steadily in one direction (`+0.08` units per wafer).
Because measuring every finished wafer under a microscope is slow and expensive, engineers adjust the next wafer's etch time using a running estimate of how far the chamber has drifted.

---

## Why Does a Standard Running-Average Filter Always Trail Permanently Behind Steady Chamber Wear?

In Lesson 07, blending `30%` of each new wafer reading into a running average beat random gauge noise cleanly.
Now watch what happens when the chamber is not merely jittering around one spot, but sliding steadily downhill by `+0.08` on every single wafer.

A single running average only estimates *where the chamber was on recent wafers*.
It has zero memory of *how fast the chamber is moving*.
Because it averages today's wafer with older wafers from three, five, and ten runs ago, its estimate always lags permanently behind the real moving chamber.

Even after a thousand wafers, the single average never catches up — leaving a permanent systematic bias of `+0.2623` on every single wafer (matching the exact math limit of `+0.2667`).

## Why Does Raising the Blending Weight Higher Fail to Solve Both Lag and Noise?

If a `30%` average lags behind the steady drift, why not crank the weight up to `90%` or `100%`?
Cranking up the weight shrinks the steady lag, yet immediately drags back the Lesson 07 trap: the recipe starts chasing random microscope noise from wafer to wafer, inflating total wafer-to-wafer spread.
One single number cannot simultaneously reject random noise *and* stay ahead of a steady moving slope.

## Why Do Direct Physical Checks Still Matter Right After a Chamber Cleaning?

Every few hundred wafers, technicians open the chamber and scrub all the residue off the walls.
In one single maintenance event, the chamber's true offset jumps abruptly back to its clean starting state.
Any slow mathematical filter — no matter how clever — takes many wafers to realize the walls were just scrubbed.
Only a direct physical inspection wafer right after cleaning resets the estimate cleanly before production resumes.

## Why Is Missing or Late Readings the True Physical Limit Here?

The bottleneck is **missing or late readings** combined with an incomplete picture of motion.
When readings arrive late with noise, ignoring the chamber's wear speed guarantees lag. Every wafer recipe aims at where the chamber *used to be* instead of where it sits now.

## Why Does Tracking Both Current Position and Wear Speed Erase the Permanent Lag?

Keep two simple running numbers instead of one:
1. A smoothed estimate of the chamber's **current offset** today.
2. A smoothed estimate of the chamber's **wear speed per wafer** (how much the offset shifts each run).

Before etching the next wafer, add one step of wear speed onto the current offset.
Now the recipe aims ahead to where the chamber sits on the next wafer — cutting permanent lag from `+0.2623` straight down to `-0.0011` while keeping noise rejection calm.

---

## Measured Before-and-After Proof

- **Single running average (position only):** Left a permanent bias of `+0.2623` (theoretical lag `+0.2667`) and average wafer error (`RMSE`) of `0.3699`.
- **Two-part tracker (position plus wear speed):** Cut permanent bias from `+0.2623` down to `-0.0011` and lowered average wafer error from `0.3699` to `0.2764`.

## What Exact Observation Would Prove This Explanation Wrong?

Compare the average error across `100` consecutive wafers under steady wear using position-only tracking versus position-plus-speed tracking.
If the average error stays near `0.0` even with position-only tracking, then the chamber is not experiencing a steady directional wear slope.
