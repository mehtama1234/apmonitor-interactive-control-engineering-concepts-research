# Wrong Valve Pairing Makes Two Controllers Fight While Return Pipes Multiply Small Bumps

**Physical Limit:** Two moves pulling together
**Real Machine:** Two coupled process units with a return recycle pipe

---

## Why Does This Machine Fail?
In many industrial units, opening valve one shifts both reading one and reading two. If each controller is paired with the weaker valve, both loops pull in opposite directions until the unit diverges. Meanwhile, a return pipe feeds part of every outlet bump right back into the inlet.

## Why Does Pushing Harder or Retuning Not Fix It?
Tuning each loop on its own cannot fix backwards pairing because the two controllers push against each other the moment both run in automatic mode.

## Which Physical Limit Is Blocking the Machine?
Two moves pulling together: shared piping and return loops couple independent actions into one wave.

## What Is Physically Moving or Waiting Inside the Machine?
Liquid moves through two linked vessels while a return line carries material back to the front. A small feed step circulates around the loop and builds up.

## Measured Before-and-After Proof
Wrong valve pairing drifted to `20.99` final error, while matched pairing settled cleanly to `0.001`. A `+15%` fresh feed increase grew into a `+40.4%` circulating surge through the return pipe.

## What Exact Test Would Prove This Explanation Wrong?
Swap the two valve-to-sensor pairs so each loop drives the reading it moves most strongly. If the unit still diverges, check for an uncontrolled recycle loop building up flow.
