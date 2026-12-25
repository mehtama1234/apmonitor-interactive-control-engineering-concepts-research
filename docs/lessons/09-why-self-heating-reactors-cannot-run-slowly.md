# A Self-Heating Chemical Reactor Runs Away Whenever Cooling Reacts Slower Than Heat Release

**Physical Limit:** Hard physical stops
**Real Machine:** Heat-releasing chemical vessel with cooling jacket and temperature sensor

---

## Why Does This Machine Fail?
Some chemical reactions release more heat as they get hotter. If an operator slows down the cooling controller to avoid valve chatter, or if a sensor lags behind, heat grows faster than cooling can remove it and temperature runs away.

## Why Does Pushing Harder or Retuning Not Fix It?
Slowing down a stable tank makes it calmer, but slowing down a self-heating reactor crosses a hard physical floor where cooling falls behind self-heating.

## Which Physical Limit Is Blocking the Machine?
Hard physical stops and travel delay: cooling must act stronger and faster than the reaction's self-heating rate.

## What Is Physically Moving or Waiting Inside the Machine?
Warm chemical inside the vessel accelerates its own reaction while cold water flows through the outer jacket. A `1.4` second sensor wait leaves the jacket blind while core heat climbs.

## Measured Before-and-After Proof
Weak cooling (`0.35` strength) caused a `+50.16°C` thermal runaway, and a `1.4` second sensor delay broke strong cooling back into runaway. Fast, strong cooling (`1.5` strength, `0.1` second wait) held `0.0°C` error.

## What Exact Test Would Prove This Explanation Wrong?
Check the ratio between the reaction's self-heating rate and the sensor wait time. If slowing cooling gain below the runaway rate still holds temperature flat, the vessel is self-cooling rather than self-heating.
