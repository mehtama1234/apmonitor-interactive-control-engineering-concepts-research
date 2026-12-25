# Adjusting 100% of Every Noisy Lab Check Makes Consecutive Batches Worse, Not Calmer

**Physical Limit:** Missing or late readings
**Real Machine:** Batch process with slow chamber drift and noisy end-of-run checks

---

## Why Does This Machine Fail?
Between runs, a chamber slowly wears while each lab measurement carries random sensor noise. Doing nothing lets the chamber drift far off target, yet correcting 100% of every lab reading treats random noise as real wear and jerks the recipe back and forth.

## Why Does Pushing Harder or Retuning Not Fix It?
Buying a faster valve does not help because the noise lives inside the lab measurement itself. Full one-step corrections copy yesterday's measurement error directly into tomorrow's batch.

## Which Physical Limit Is Blocking the Machine?
Missing or late readings: noisy, rare checks cannot separate random error from steady wear in one single reading.

## What Is Physically Moving or Waiting Inside the Machine?
Each batch finishes, goes to inspection, and returns one noisy number. Taking a small weighted fraction (`0.3`) averages out random noise while still following real chamber wear.

## Measured Before-and-After Proof
No updates drifted to `3.85` average error and `100%` single-run updates gave `0.64` error with large recipe swings (`0.51`). Blended `0.3` updates cut average error to `0.55` with `3.9` times calmer recipe moves (`0.13`).

## What Exact Test Would Prove This Explanation Wrong?
Compare `0.3` blended updates against `1.0` full updates over thirty runs. If `1.0` updates yield lower error and calmer moves, measurement noise is near zero and wear is jumping abruptly.
