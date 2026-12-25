# Quiet Operating Records Show the Backwards Direction Until You Make Planned Valve Steps

**Physical Limit:** Missing test movement
**Real Machine:** Water tank level and inlet valve

---

## Why Does This Machine Fail?
While an automatic controller is running, it opens the inlet valve whenever water level drops and closes it whenever level rises. Because the controller pushes opposite to outside upsets, quiet everyday logs record the controller's reaction rather than how the tank moves on its own.

## Why Does Pushing Harder or Retuning Not Fix It?
Fitting a model to more quiet logs only collects more examples of the controller canceling upsets. Without independent valve movement, no math can separate the valve's push from the outside leak.

## Which Physical Limit Is Blocking the Machine?
Missing test movement: you cannot learn how a physical machine responds from records where nothing moved independently.

## What Is Physically Moving or Waiting Inside the Machine?
Water flows into a tank through an inlet valve and drains out the bottom. When water stands higher, pressure at the bottom is stronger, so both the tank's sensitivity and its filling speed double.

## Measured Before-and-After Proof
Quiet automatic tank logs produced a backwards sensitivity of `-0.40` instead of the true `+2.00`. Planned multi-level valve steps recovered the real response: `+2.10` at low water level and `+4.10` at high water level.

## What Exact Test Would Prove This Explanation Wrong?
Make small, planned independent valve steps at two different water levels. If the measured slope still comes out negative, check the valve wiring or reverse-acting hardware.
