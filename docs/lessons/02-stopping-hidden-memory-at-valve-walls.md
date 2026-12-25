# Ignoring a 100% Valve Stop Piles Up Hidden Memory That Causes Delayed Surges

**Physical Limit:** Hard physical stops
**Real Machine:** Flow valve hitting 100% open

---

## Why Does This Machine Fail?
A controller keeps a running sum of past target error so small steady gaps eventually disappear. When supply pressure drops, the valve opens all the way to 100% and cannot open further, yet an unclamped controller keeps adding error into its running memory.

## Why Does Pushing Harder or Retuning Not Fix It?
Lowering the controller's speed only makes normal operation sluggish. The surge happens because piled-up memory stays huge after supply returns, holding the valve wide open even after flow has already crossed the target.

## Which Physical Limit Is Blocking the Machine?
Hard physical stops: a valve cannot move past 0% shut or 100% open.

## What Is Physically Moving or Waiting Inside the Machine?
Fluid pushes through a valve whose stem is pressed firmly against its physical 100% stop. The software number keeps climbing while the real metal stem stands still.

## Measured Before-and-After Proof
Clamping controller memory at the 100% valve wall cut surges past target by `78.7%` (`22.24` down to `4.75`) and cut total error from `253.9` down to `72.8`.

## What Exact Test Would Prove This Explanation Wrong?
Freeze or bleed off controller memory the moment the valve hits 100% open. If the surge after supply returns does not drop sharply, look for a sticking valve stem or a slow sensor.
