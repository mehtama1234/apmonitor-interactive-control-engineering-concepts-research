# Ignoring Active Medicine Already Absorbing in the Body Causes Dangerous Blood-Sugar Crashes

**Physical Limit:** Missing or late readings
**Real Machine:** Insulin pump dosing under delayed absorption and high patient sensitivity

---

## Why Does This Machine Fail?
Injected insulin takes time to absorb and cannot be pulled back out of the body once given. If a controller reacts to a temporary post-meal glucose spike without counting insulin already active from earlier doses, stacked doses crash blood sugar later.

## Why Does Pushing Harder or Retuning Not Fix It?
Tightening the glucose target makes crashes worse because the controller cannot undo an overdose. Counting active pending insulin and guarding the low-side cliff prevents stacking.

## Which Physical Limit Is Blocking the Machine?
Missing or late readings and one-sided action: delayed absorption plus irreversible dosing makes low-side error far more dangerous than brief high-side error.

## What Is Physically Moving or Waiting Inside the Machine?
Insulin enters under the skin and lowers blood sugar over the next few hours. On a `3.2` times more sensitive patient, every extra unit pushes blood sugar down much farther.

## Measured Before-and-After Proof
A naive controller stacked `40.5` units and crashed glucose to `68.76 mg/dL` with `40.0` minutes of dangerously low sugar. Counting active insulin cut total dose to `22.1` units and held `96.35 mg/dL` (`0.0` minutes low).

## What Exact Test Would Prove This Explanation Wrong?
Track pending active insulin across meals for a sensitive patient model. If low-sugar dips still appear, check whether meal size or insulin absorption time is underestimated.
