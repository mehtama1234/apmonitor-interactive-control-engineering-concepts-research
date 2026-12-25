# Holding One Fixed Temperature Wastes Money When Electricity Prices Change Every Hour

**Physical Limit:** Wrong short-term goal
**Real Machine:** Cold storage room facing low off-peak and high peak electricity prices

---

## Why Does This Machine Fail?
A standard controller holds a cold room at one fixed temperature all day long. That fixed target forces compressors to run hard during expensive afternoon peak hours even though the room stays safely cold across a wide temperature band.

## Why Does Pushing Harder or Retuning Not Fix It?
Tuning the temperature loop tighter cannot save money because the loop obeys the wrong goal. It holds one rigid number instead of using the safe temperature band to shift cooling into cheap hours.

## Which Physical Limit Is Blocking the Machine?
Wrong short-term goal: holding a fixed proxy target ignores real hourly energy prices.

## What Is Physically Moving or Waiting Inside the Machine?
Cold air and chilled goods hold thermal energy inside insulated walls. Cooling harder during cheap morning hours lets the room coast safely upward during peak-price hours without crossing its warm limit.

## Measured Before-and-After Proof
Price-aware cooling cut daily electricity cost by `10.1%` (`$7.75` down to `$6.97`) while keeping room temperature strictly inside `-20.5°C` to `-16.1°C`.

## What Exact Test Would Prove This Explanation Wrong?
Test price-aware pre-cooling on a flat-price tariff day. If the planner still swings compressor power when electricity prices never change, the cost rule is misconfigured.
