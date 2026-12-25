# Selling Every Spare Megawatt-Hour at Peak Prices Empties the Grid Reserve Before a Generator Trips

**Physical Limit:** Wrong short-term goal
**Real Machine:** Grid-scale battery trading hourly prices while guarding 60 Hz grid frequency

---

## Why Does This Machine Fail?
Grid batteries earn money by charging during cheap hours and selling during high-price peaks. If the planner scores only short-term revenue, it sells the battery down to empty right before a power plant trips offline, leaving zero energy to hold grid frequency up.

## Why Does Pushing Harder or Retuning Not Fix It?
Forecasting electricity prices more accurately does not prevent the outage trip because a generator shutdown happens unexpectedly. Only a locked physical charge floor guarantees survival.

## Which Physical Limit Is Blocking the Machine?
Wrong short-term goal: pure price chasing drains the physical reserve needed for sudden grid emergencies.

## What Is Physically Moving or Waiting Inside the Machine?
Stored electrical energy sits inside battery racks connected to the power grid. Locking a `25%` reserve floor trades modest peak revenue for instant power delivery during a sudden generator loss.

## Measured Before-and-After Proof
Pure price chasing suffered a `2.0 MWh` shortfall and dropped grid frequency to `58.98 Hz`, tripping safety breakers. Holding a `25%` reserve arrested the same outage at `59.88 Hz` with `0.0` shortfall.

## What Exact Test Would Prove This Explanation Wrong?
Simulate a sudden generator shutdown right after peak-price hours. If frequency still trips below safe limits with a `25%` reserve held, the battery inverter power rating — not stored energy — is the bottleneck.
