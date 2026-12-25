# Measuring Incoming Shocks Early Beats Waiting for Error to Reach the Main Tank

**Physical Limit:** Waiting and travel time
**Real Machine:** Upstream demand change and fast inner valve

---

## Why Does This Machine Fail?
A slow main tank takes time to fill or drain. If a single controller waits until the main tank level visibly drifts before moving the valve, the incoming shock has already pushed the tank far off target.

## Why Does Pushing Harder or Retuning Not Fix It?
Cranking up the main controller's strength makes the tank swing back and forth because the reaction still starts late. Speeding up a late correction cannot erase the time lost before the error appeared.

## Which Physical Limit Is Blocking the Machine?
Waiting and travel time: waiting for a slow tank to show error guarantees a late response.

## What Is Physically Moving or Waiting Inside the Machine?
Incoming demand changes at the pipe inlet first, then travels into the main vessel. A fast inner valve loop cancels supply pressure swings at the valve before they reach the tank.

## Measured Before-and-After Proof
Measuring incoming demand early with a fast inner flow loop cut peak error from `0.349` to `0.025`. Total vessel error dropped by `95.0%` (`10.76` down to `0.53`).

## What Exact Test Would Prove This Explanation Wrong?
Turn off the early demand sensor while keeping the fast inner valve on. If total vessel error stays near `0.53`, the incoming demand was not the main cause of the swings.
