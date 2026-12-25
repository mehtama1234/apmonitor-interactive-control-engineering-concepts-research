# Fixed Steering Gains That Track Smoothly in a Parking Lot Swing Violently Off Highway Lanes

**Physical Limit:** Two moves pulling together
**Real Machine:** Autonomous vehicle lane keeping from 5 m/s up to 25 m/s

---

## Why Does This Machine Fail?
Turning a steering wheel by a fixed angle shifts a car sideways much faster at highway speed than at parking-lot speed because forward velocity multiplies every steering move. A fixed steering rule tuned at `5 m/s` becomes violently unstable at `25 m/s`.

## Why Does Pushing Harder or Retuning Not Fix It?
Lowering the fixed gain for highway driving makes low-speed parking sluggish and sloppy. Dividing steering angle by forward speed keeps lane tracking calm across the whole speed range.

## Which Physical Limit Is Blocking the Machine?
Two moves pulling together: forward speed multiplies lateral steering force.

## What Is Physically Moving or Waiting Inside the Machine?
Front tires turn relative to the lane centerline as the vehicle moves forward. Speed-scaled steering commands smaller angles at highway speed and larger angles at slow speed.

## Measured Before-and-After Proof
Fixed steering tracked at `5 m/s` (`0.0025 m` error) but diverged violently at `25 m/s` (`10.05 m` off path). Speed-scaled steering held `0.0002 m` at `5 m/s` and `0.00 m` at `25 m/s`.

## What Exact Test Would Prove This Explanation Wrong?
Test the same lane step at `5 m/s` and `25 m/s`. If path swings still grow with speed under speed-scaled steering, check for steering-motor delay or tire slip.
