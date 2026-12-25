# Wrong Valve Pairing Turns Two Calm Controllers Into a Tug-of-War and Return Pipes Multiply Surges

**Physical Limit:** Two moves pulling on the same machine
**Real Machine:** Two-valve mixing unit paired with a downstream chemical reactor that sends unreacted material back through a return pipe
**Lab Proof:** `labs/lab06_multivariable_coupling_plantwide_control.py`

---

## Start From Scratch: What Is Physically Inside This Machine?

Picture two connected everyday situations on a factory floor.
First, picture a mixing tank with two valves (Valve 1 and Valve 2) and two readings (Output 1 and Output 2).
Moving Valve 1 changes *both* readings at the same time, and moving Valve 2 also changes *both* readings.

Second, picture a reactor connected to a separator with a return pipe.
The reactor converts only part of the incoming raw material on one pass. The separator sends all leftover raw material back to the reactor inlet through a return loop so nothing goes to waste.

---

## Why Do Two Individually Stable Controllers Fight Each Other Until Both Drift Away?

Suppose an engineer assigns Valve 1 to hold Output 1, and Valve 2 to hold Output 2.
Tested one at a time while the other valve sits still, each controller looks completely calm.
Now turn *both* automatic controllers on at the same time.

When Valve 2 moves to keep Output 2 steady, it pushes through the shared fluid and flips the effective direction of Valve 1 on Output 1.
What used to push Output 1 *up* now pushes Output 1 *down* whenever the second controller is active.
Controller 1 sees error growing, so it pushes harder in the wrong direction, forcing Controller 2 to push even harder back — turning two calm loops into a runaway tug-of-war.

## Why Does Slowing Down Both Controllers Fail to Stop a Wrong-Pairing Tug-of-War?

Slowing down a controller that is pushing in the flipped direction does not reverse the sign.
It merely makes the unit drift away more slowly.
As long as each valve is paired with the reading where the *other* loop reverses its sign, no tuning adjustment can ever make both loops agree.

## Why Does a Small 15% Fresh-Feed Bump Grow Into a 40% Surge Inside a Return Pipe?

Trace the material moving around the reactor-separator return loop.
When fresh feed steps up by `+15%`, more raw material enters the reactor.
Because the reactor is finite and only converts a fixed share per pass, extra unreacted material spills out the back into the separator.

The separator faithfully pumps that extra unreacted material straight back to the reactor inlet.
Now the reactor receives *both* the `+15%` fresh feed bump *and* the returning wave, which creates an even larger leftover wave on the next pass.
Each trip around the loop piles on top of the last until circulating flow swells by `+40.37%` — nearly three times larger than the original feed bump.

## Why Is Two Moves Pulling on the Same Machine the True Physical Limit Here?

The bottleneck is **two moves pulling on the same machine** (coupled paths and circulating return flow).
When valves share pipes or material loops back to the inlet, individual units no longer act alone.
A move made for one goal physically pushes on another goal at the exact same moment.

## Why Do Matched Valve Pairing and Fixed Total-Flow Rules Calm the Whole Plant?

First, measure how strongly each valve moves each output alone and while the other loop runs. Pair each valve only with the output where its direction never flips (`+1.33` instead of `-0.33`).
Second, on any unit with a return pipe, hold total reactor inlet flow steady. Adjust fresh makeup flow to fill the gap instead of forcing the return loop to absorb every feed bump.

---

## Measured Before-and-After Proof

- **Wrong valve pairing (`-0.3333` interaction factor):** Turning both controllers on caused steady divergence, ending at `20.9948` error.
- **Matched valve pairing (`+1.3333` interaction factor):** Both outputs settled cleanly to target with `0.001` final error.
- **Return-pipe surge:** A `+15%` fresh-feed step multiplied through the return loop into a `+40.37%` circulating flow surge.

## What Exact Observation Would Prove This Explanation Wrong?

Flip the two valve assignments so each controller drives its matched positive-sign output while keeping the same controller speeds.
If both outputs still diverge to `20` error after swapping the wiring, look for a broken valve or miswired sensor rather than valve-pairing conflict.
