# Using One Fixed Controller Strength on Slow Heaters and 9x Faster Cooling Spray Causes Hammering

**Physical Limit:** Hard physical stops
**Real Machine:** Vertical pressurizer with slow electric heaters and 9x stronger cold water spray

---

## Why Does This Machine Fail?
In a nuclear pressurizer, cold water spray drops pressure nine times faster than electric heaters raise it. Using one symmetric rule for both sides makes the spray plunge pressure too far, forcing heaters back on in repeated back-and-forth reversals.

## Why Does Pushing Harder or Retuning Not Fix It?
Slowing the whole loop down leaves heater recovery sluggish, while speeding it up makes the cold spray slam pressure down. Each side must be scaled to its true physical strength.

## Which Physical Limit Is Blocking the Machine?
Hard physical stops and asymmetric power: one fixed gain cannot match two devices whose physical strength differs by nine to one.

## What Is Physically Moving or Waiting Inside the Machine?
Steam fills the top of a vertical vessel above hot water. Bottom heaters boil water slowly to raise pressure, while top cold spray condenses steam nine times faster to drop pressure.

## Measured Before-and-After Proof
One fixed rule triggered `9` heater-spray reversals and a `0.597 bar` pressure undershoot. Scaling controller strength to match the `9:1` power ratio cut reversals from `9` down to `3`.

## What Exact Test Would Prove This Explanation Wrong?
Check valve reversal counts before and after scaling spray gain down by nine. If heaters and spray still fight back and forth, check for a deadband gap or sticky spray valve.
