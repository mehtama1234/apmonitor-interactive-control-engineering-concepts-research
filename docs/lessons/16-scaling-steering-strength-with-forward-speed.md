# Fixed Steering That Feels Smooth in a Parking Lot Whipsaws Violently at Highway Speed

**Physical Limit:** Two moves pulling together (forward speed multiplying steering force)
**Real Machine:** Self-driving vehicle tracking a lane center from slow parking speed (`5 m/s`) up to highway speed (`25 m/s`)
**Lab Proof:** `labs/lab16_motion_robotics_contact_allocation.py`

---

## Start From Scratch: What Is Physically Inside This Machine?

Picture a car steering itself down the center of a straight road lane.
A camera measures two simple physical errors: how far sideways the front wheels sit from the lane center, and how many degrees the car's nose is angled away from the road direction.
A steering motor turns the front tires left or right to pull the car smoothly back onto the lane center.

Now watch what happens when the car drives at `5` meters per second (slow parking-lot speed) versus `25` meters per second (highway speed, roughly `56 mph`).

---

## Why Does a Steering Rule That Tracks Smoothly at 5 m/s Swing 10 Meters Off the Road at 25 m/s?

Suppose an engineer writes one simple fixed rule: for every meter the car drifts right of center, turn the front wheels left by a fixed angle.
At `5 m/s`, that fixed steering angle pulls the car gently back to the lane center and holds `0.0025` meters of final error — completely smooth.

Now accelerate the exact same car to `25 m/s` (`5×` faster) without changing the steering rule.
At `25 m/s`, turning the front wheels by that exact same angle throws the car sideways five times faster every single second.
Before the car finishes straightening out, it blasts right across the lane center into the opposite shoulder, triggers an equally violent turn back, and whipsaws `10.05` meters off the road.

## Why Does Just Making the Fixed Steering Weak Enough for Highway Speed Break Parking-Lot Driving?

If highway speed makes fixed steering five times too aggressive, why not turn the fixed steering strength down by `5×` everywhere?
Turn it down for `25 m/s`, and now at `5 m/s` in a tight parking lot the car turns far too sluggishly to hold a curve or park inside a narrow lane.
One constant steering number cannot match a physical vehicle whose sideways turning rate multiplies directly with forward speed.

## Why Does Forward Speed Physically Multiply How Fast a Tire Pulls a Car Sideways?

Look at the front tires rolling on asphalt.
A tire turned by a small angle travels diagonally across the road.
In one second, how far sideways does the car move?
It moves sideways by forward speed multiplied by that steering angle.
Double the forward speed, and the exact same wheel angle produces double the sideways lunge every second.

## Why Is Speed-Multiplied Motion Coupling the True Physical Limit Here?

The bottleneck is **coupled physical motion**: forward speed and steering angle do not act separately — they multiply together on the road surface.
Ignoring forward speed inside the steering rule forces a `5×` jump in effective aggressiveness between a parking lot and a highway.

## Why Does Dividing Steering Strength by Forward Speed Keep the Car Calm at Every Speed?

Divide the sideways-error steering term directly by current forward speed (plus a small floor so it never divides by zero at a standstill), and add the heading-angle alignment directly.
At `5 m/s`, the front wheels turn generously to center the car cleanly (`0.0002` meters final error).
At `25 m/s`, the rule automatically trims steering angles down by `5×`, keeping sideways recovery calm and holding `0.00` meters final path error with zero whipsaw.

---

## Measured Before-and-After Proof

- **Fixed steering rule:** Tracked smoothly at `5 m/s` (`0.0025` meters final error), yet diverged violently at `25 m/s`, swinging `10.054` meters off path.
- **Speed-scaled steering rule:** Converged cleanly at both `5 m/s` (`0.0002` meters final error) and `25 m/s` (`0.00` meters final error, `0.729` total path error).

## What Exact Observation Would Prove This Explanation Wrong?

Keep the speed-scaled steering rule active and test the vehicle at both `5 m/s` and `25 m/s` from the same `1`-meter sideways offset.
If the vehicle still whipsaws off the lane at `25 m/s` while staying calm at `5 m/s`, inspect tire slip or steering-motor lag rather than missing speed scaling.
