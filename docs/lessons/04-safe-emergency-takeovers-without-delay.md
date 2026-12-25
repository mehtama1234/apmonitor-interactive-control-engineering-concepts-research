# Keeping a Waiting Safety Controller Pinned to the Live Valve Cuts Takeover Delay From Seconds to Fractions

**Physical Limit:** Hard physical stops
**Real Machine:** Normal flow loop and backup pressure safety loop sharing one valve

---

## Why Does This Machine Fail?
A vessel uses a normal flow controller most of the day and a backup pressure-safety controller only during high-pressure spikes. While the backup sits idle, its internal memory can drift far away from where the real valve sits.

## Why Does Pushing Harder or Retuning Not Fix It?
Tightening the safety alarm threshold does not fix the delay. When pressure spikes, the waking backup controller must still unwind seconds of drifted memory before its command reaches the live valve position.

## Which Physical Limit Is Blocking the Machine?
Hard physical stops: a safety ceiling cannot wait for an idle controller to unwind drifted memory.

## What Is Physically Moving or Waiting Inside the Machine?
Gas pressure builds rapidly inside a closed vessel while the shared valve stays open under normal flow control. Until the backup command passes the normal command, the valve never starts closing.

## Measured Before-and-After Proof
Pinning the waiting safety controller to the live valve cut takeover time from `12.5` seconds to `0.3` seconds. Time above the `80.0` safety ceiling dropped from `17.3` seconds to `0.0` seconds (peak `75.99` vs `95.19`).

## What Exact Test Would Prove This Explanation Wrong?
Pin the idle safety controller's memory directly to the measured valve position. If takeover during a pressure spike still takes more than a second, check for a slow valve or sticky selector switch.
