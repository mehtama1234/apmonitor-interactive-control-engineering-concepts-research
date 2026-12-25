# Pipe Travel-Time Predictors Swing Wildly Whenever Plant Flow Slows Down

**Physical Limit:** Waiting and travel time
**Real Machine:** Heated liquid moving through a long pipe

---

## Why Does This Machine Fail?
A delay predictor forecasts when today's valve move will reach the far end of a long pipe so the controller stops pushing twice. When plant flow slows by 35%, the real fluid takes 35% longer to arrive, so the forecast arrives early and fights the real fluid.

## Why Does Pushing Harder or Retuning Not Fix It?
Pushing harder makes the swings worse because every early correction collides with the late-arriving wave. Exact delay cancellation works only when the assumed wait time matches the real pipe.

## Which Physical Limit Is Blocking the Machine?
Waiting and travel time: no controller can shrink the physical seconds fluid spends traveling down a pipe.

## What Is Physically Moving or Waiting Inside the Machine?
Warm liquid enters one end of a long pipe and travels at the current flow speed before touching the outlet thermometer. Slower flow stretches that blind wait.

## Measured Before-and-After Proof
With an exact travel-time model, total error dropped from `21.85` to `11.71`. Under an unmodeled `35%` flow slowdown, the predictor spiked error to `32.15` and `83.0%` swings, while a slower delay-safe rule stayed calm at `5.0%`.

## What Exact Test Would Prove This Explanation Wrong?
Update the predicted travel time directly from live flow speed or switch to a slower delay-safe rule. If the swings do not calm down, check for valve sticking rather than travel delay.
