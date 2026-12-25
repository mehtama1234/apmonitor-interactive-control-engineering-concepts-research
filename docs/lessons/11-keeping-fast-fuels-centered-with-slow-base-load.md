# Letting Slow Base Fuel Carry Steady Load Keeps Fast Fuel Off Its Stops for Sudden Shocks

**Physical Limit:** Hard physical stops and multi-hour wait time
**Real Machine:** Iron blast furnace fed by fast powdered coal injection at the bottom and slow solid coke loaded at the top
**Lab Proof:** `labs/lab11_mining_metals_sparse_assay_control.py`

---

## Start From Scratch: What Is Physically Inside This Machine?

Picture a towering iron blast furnace melting ore into liquid metal at the bottom hearth.
Operators have two different fuels to control hearth heat:
1. **Fast powdered coal** blown directly into the hot bottom hearth through side lances — it changes hearth temperature within minutes, yet its lance has a narrow hard limit (`+10` maximum stop).
2. **Slow solid coke** loaded into the top of the furnace carries huge steady heat. Yet it takes many hours to sink down the shaft before reaching the bottom hearth.

---

## Why Does Using Fast Coal Alone Leave the Furnace Defenseless Against a Second Cold Shock?

When raw ore arrives wetter or colder than expected, hearth temperature starts falling.
Fast coal reacts immediately and ramps up to catch the drop.
That works for the first hour.

Now suppose the colder ore continues all afternoon.
Because nobody hands that steady extra heat load over to the slow top coke, fast coal stays pinned right against its `+10` maximum stop hour after hour (`36.5` hours straight).
Even at `+10` wide open, fast coal runs out of capacity, leaving hearth temperature `8.0°C` too cold.

Worse still, when a *second* sudden cold shock arrives, the fast coal lance has zero room left to move up.
The hearth takes the full hit unprotected, piling up `137.0` total error.

## Why Does Retuning the Fast Coal Controller Never Create Extra Capacity?

No tuning knob can push a coal lance past `100%` wide open.
Once a fast tool sits jammed against its hard physical stop, making its controller faster or slower changes nothing.
The only way to restore fast protection is to pull the fast fuel back toward the center of its operating range.

## Why Can Slow Top Coke Not Replace Fast Coal Completely?

Why not drop fast coal and use huge slow coke for everything?
Because coke dumped at the top takes hours to descend to the bottom hearth.
By the time extra coke reaches the bottom, a sudden cold shock would have already chilled the molten metal and frozen the tap hole.

Each fuel has an opposite physical job: fast coal has speed without range, and slow coke has range without speed.

## Why Is Missing Spare Range at a Hard Stop the True Physical Limit Here?

The bottleneck is **hard physical stops paired with multi-hour travel delay**.
Fast equipment with narrow range must never be wasted carrying permanent steady load.
Its job is to stay near the middle (`0`) so it always has spare stroke both upward and downward when the next sudden upset hits.

## Why Does Gradually Handing Steady Load From Fast Coal to Slow Coke Protect Both Upset and Economy?

Keep fast coal controlling live hearth temperature for quick shocks, while adding a gentle second loop that watches *where the fast coal lance is sitting*.
Whenever fast coal stays above center (`0`), the slow loop steadily increases top coke (`+18.23`).
Hours later, that extra coke descends into the hearth and raises base heat. Fast coal backs off to center (`-0.33`), ready to catch the next sudden cold shock cleanly.

---

## Measured Before-and-After Proof

- **Fast coal alone:** Pinned at its `+10` maximum stop for `36.5` hours, left `8.0°C` permanent hearth error, and suffered `137.0` error on the second cold shock.
- **Fast coal centered by slow coke:** Cut pinned time to `5.75` hours and centered coal at `-0.328`. Final error dropped to `0.336°C`, and second-upset error fell from `137.0` to `12.07`.

## What Exact Observation Would Prove This Explanation Wrong?

Track how many hours per week fast coal sits above `90%` or below `10%` after turning on slow coke handoff.
If fast coal still stays pinned at `100%` for days, inspect whether the slow top coke feeder has itself hit a physical limit or jammed.
