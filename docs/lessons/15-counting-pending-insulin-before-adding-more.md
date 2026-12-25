# Stacking Fresh Insulin While Earlier Doses Are Still Active Crashes Blood Sugar Into Danger

**Physical Limit:** Missing or late readings paired with one-sided safety risk
**Real Machine:** Automated insulin pump dosing a person after a meal whose body absorbs insulin over hours and responds `3.2×` more strongly than average
**Lab Proof:** `labs/lab15_biological_human_sparse_safety_control.py`

---

## Start From Scratch: What Is Physically Inside This Machine?

Picture an automated insulin pump connected to a person with Type 1 diabetes.
A tiny sensor under the skin reads blood sugar every five minutes, and the pump pushes small doses of insulin to bring high blood sugar back down after a meal.

Two unforgiving physical facts govern human biology here:
1. **Insulin acts slowly and lingers for hours:** A dose pushed under the skin takes hours to finish lowering blood sugar. Earlier doses keep pushing sugar down long after injection.
2. **You can only push blood sugar one way:** An insulin pump can lower blood sugar, yet it can *never* pump sugar back in if it gives too much. High blood sugar for an hour is uncomfortable; dangerously low blood sugar below `70 mg/dL` can cause unconsciousness within minutes.

---

## Why Does a Naive Automatic Pump Crash Blood Sugar After a Normal Meal?

Right after a meal, food digests quickly and blood sugar rises.
A naive pump sees high blood sugar and pushes a dose of insulin.
Fifteen minutes later, the sensor still reads high because that first insulin dose has barely begun absorbing into the bloodstream.

The naive pump forgets about the insulin already sitting under the skin. Seeing the still-high reading, it pushes a *second* large dose — and a *third* dose fifteen minutes later.
Two hours later, all three stacked doses hit peak strength together at the exact moment meal digestion finishes.
On a person `3.2×` more insulin-sensitive than average, that stacked wave (`40.47` units) crashes blood sugar to `68.76 mg/dL`. The person stays in dangerously low blood sugar for `40` minutes.

## Why Can Waiting for Low Blood Sugar Before Stopping Insulin Never Prevent the Crash?

Once insulin is already injected under the skin, turning the pump off to `0` cannot pull that insulin back out of the body.
By the time blood sugar crosses downward through `90 mg/dL`, two hours of already-injected insulin are still in the pipeline pushing sugar lower.
Stopping *after* the drop starts is physically too late.

## Why Is Treating Too-High and Too-Low Errors Equally Dangerous in Biology?

On a water tank, being `10%` too high and `10%` too low carry nearly equal cost.
In a human body, being mildly high at `160 mg/dL` for thirty minutes is far safer than crashing below `70 mg/dL` for thirty minutes.
Any controller that treats upside error and downside error symmetrically ignores the sharp one-sided cliff of human safety.

## Why Is Missing Pending-Dose Information the True Physical Limit Here?

The bottleneck is **missing state information inside a slow biological delay** paired with **one-sided action** (you can only lower sugar, never raise it).
Looking only at the current blood-sugar reading hides the most critical physical quantity in the room: how much active insulin is already sitting inside the body waiting to take effect.

## Why Does Tracking Active Insulin on Board Cut Dangerous Low-Sugar Time From 40 Minutes to Zero?

Keep a running physical count of every recent dose still decaying inside the body — called **insulin on board**.
Before computing any new dose, subtract the blood-sugar drop already promised by that pending insulin, and cap dosing conservatively because downward crashes are far more dangerous than brief highs.
Total insulin delivered drops from `40.47` to `22.07` units, keeping minimum blood sugar safely at `96.35 mg/dL` with `0.0` minutes below `70 mg/dL`.

---

## Measured Before-and-After Proof

- **Naive pump ignoring pending insulin (`3.2×` sensitive person):** Pushed `40.47` total insulin units, crashed blood sugar to `68.76 mg/dL`, and spent `40.0` minutes below the safe `70 mg/dL` blood-sugar floor.
- **Pending-insulin-aware one-sided pump:** Pushed `22.07` total insulin units, held minimum blood sugar at `96.35 mg/dL`, and achieved `0.0` minutes below `70 mg/dL`.

## What Exact Observation Would Prove This Explanation Wrong?

Enable pending-insulin accounting on the `3.2×` insulin-sensitive meal test.
If blood sugar still crashes below `70 mg/dL` for `20+` minutes, then the assumed insulin absorption duration is set too short for that person's body.
