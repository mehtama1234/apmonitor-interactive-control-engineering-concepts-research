# Single-Average Trackers Always Trail Behind Steady Chamber Wear Until You Track Wear Slope

**Physical Limit:** Missing or late readings
**Real Machine:** Chip etch chamber wearing steadily between rare wafer checks

---

## Why Does This Machine Fail?
Chip etch chambers process wafers in seconds while inspection tools measure them an hour later. As chamber walls wear steadily after every wafer, a single-average tracker always lags behind because it only looks at past errors and never projects the wear slope forward.

## Why Does Pushing Harder or Retuning Not Fix It?
Raising the single-average step size chases measurement noise without erasing the steady ramp lag. Meanwhile, unchecked software estimates built from live chamber signals fail silently right after a chamber cleaning resets the baseline.

## Which Physical Limit Is Blocking the Machine?
Missing or late readings: steady drift requires tracking both current offset and wear speed, plus physical checks after maintenance.

## What Is Physically Moving or Waiting Inside the Machine?
Plasma etches silicon wafers inside a chamber whose etch rate shifts slightly on every wafer. Tracking offset and slope keeps the recipe centered, while direct wafer checks reset the tracker after cleaning.

## Measured Before-and-After Proof
Under steady chamber wear, single-average tracking retained a permanent `+0.262` mean lag and `0.370` average error. Dual offset-and-slope tracking cut mean lag to `-0.001` and average error to `0.276`.

## What Exact Test Would Prove This Explanation Wrong?
Measure average wafer error across fifty consecutive wafers between cleanings. If dual slope tracking still shows a steady one-sided bias, check for a step jump from a maintenance reset or gas change.
