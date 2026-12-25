# Chasing Every Noisy End-of-Batch Reading Doubles Recipe Swings Instead of Holding Quality Steady

**Physical Limit:** Missing or late readings
**Real Machine:** Batch manufacturing chamber where quality is measured once after each finished run
**Lab Proof:** `labs/lab07_nonlinear_stability_batch_run_to_run.py`

---

## Start From Scratch: What Is Physically Inside This Machine?

Picture a precision batch chamber — such as a wafer etching tool or a specialty chemical batch reactor.
You load a recipe, run the batch from start to finish, take the finished part out, and measure its thickness or purity on a lab gauge.
You cannot adjust the recipe mid-batch; you only update the recipe for the *next* run based on what you measured after the *last* run.

Two different physical effects show up in every single lab reading:
1. **Real slow chamber wear:** Walls gradually coat or wear down from run to run, slowly pushing true output away from target.
2. **Random gauge noise:** Every lab measurement jitters randomly up and down around the true part value.

---

## Why Does Correcting 100% of Each Batch's Error Make the Next Batch Worse?

Suppose your finished batch measures `+0.8` units above target.
A tempting rule is simple: subtract the full `0.8` from the next batch's recipe so the error disappears in one shot.
Here is the trap: you cannot tell from one single number how much of that `+0.8` was real chamber wear and how much was a random `+0.6` bounce on the lab gauge.

When you subtract the full `0.8`, you accidentally inject `-0.6` of fake correction into the next batch.
On the next run, the real part now comes out `-0.6` *too low*, plus a fresh random gauge bounce — causing your recipe to whipsaw back and forth on every single run.

## Why Does Ignoring Lab Readings Completely Also Fail Over Dozens of Batches?

If over-correcting chases random noise, why not leave the recipe frozen forever?
Because real chamber walls genuinely wear down batch after batch.
If you never adjust the recipe, the real part drifts steadily further and further away from target until every single batch fails inspection.

## Why Are Slow Wear and Random Jitter Impossible to Separate From One Single Reading?

A single number on a gauge is the sum of two hidden pieces: true chamber position plus random measurement noise.
One reading gives you one equation with two unknowns.
The only way to separate a steady drift from random up-and-down jitter is to average across a sequence of runs.

## Why Is Missing or Late Readings the True Physical Limit Here?

The bottleneck is **missing or late readings** — specifically noisy, once-per-batch measurements.
Because each reading is both late (arriving only after the batch ends) and noisy, treating any single reading as pure truth guarantees you will over-steer into random noise.

## Why Does Taking Small Weighted Steps (30% Per Run) Beat Both Doing Nothing and Full Correction?

Instead of jumping `100%` of the latest reading, blend only `30%` of the newest error into your running estimate of chamber wear while keeping `70%` of your previous estimate.
Random up-and-down gauge jitter cancels itself out across runs because positive and negative bounces average near zero.
Meanwhile, real steady wear pushes in the same direction every run, so the `30%` weighted steps track the real wear steadily while keeping recipe changes nearly four times calmer.

---

## Measured Before-and-After Proof

- **Leaving the recipe frozen (`0%` update):** Chamber wear dragged average error all the way out to `3.8548`.
- **Correcting `100%` after every run:** Chased gauge jitter, leaving higher error (`0.6441`) and violent average recipe swings of `0.5094` per batch.
- **Small `30%` weighted steps:** Achieved the lowest error (`0.5454`) with `3.9×` calmer recipe moves (`0.129` average move per batch).

## What Exact Observation Would Prove This Explanation Wrong?

Switch the update weight from `100%` down to `30%` on a chamber with noisy end-of-batch gauges.
If batch-to-batch error gets *larger* at `30%` than at `100%`, then the chamber is experiencing abrupt jumps rather than gradual wear plus random gauge noise.
