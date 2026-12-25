# Holding One Fixed Temperature Wastes Money When Electricity Prices Change Every Hour

**Physical Limit:** Wrong short-term goal
**Real Machine:** Insulated cold-storage warehouse whose cooling compressors face cheap off-peak and expensive peak electricity hours
**Lab Proof:** `labs/lab08_mpc_economic_optimization_frontier.py`

---

## Start From Scratch: What Is Physically Inside This Machine?

Picture a large insulated cold-storage warehouse full of frozen food.
Electric compressors pump heat out of the room to keep the goods safely frozen anywhere between `-22°C` and `-16°C`.
Warm outside air slowly leaks through the walls all day long.

Meanwhile, the electric utility does not charge one flat price all day.
Electricity is cheap in the morning and expensive during afternoon peak hours when the whole city runs air conditioning.

---

## Why Does a Perfectly Tuned Temperature Controller Still Waste Over 10% on Daily Power Bills?

A traditional controller is given one rigid instruction: hold the room at `-18°C` every single minute of the day.
It obeys that rule faithfully.
When afternoon peak electricity prices hit and warm air leaks through the walls, the controller fires up the compressors at full expensive rates just to keep the thermometer pinned at `-18°C`.

Look at the real product safety rule, however: the frozen food is just as safe at `-20.5°C` or `-16.1°C` as it is at `-18°C`.
By pinning temperature to one rigid line in the middle, the controller throws away the room's entire safe temperature band during the cheapest hours of the day.

## Why Can Tuning the Temperature Loop Tighter Never Save a Single Dollar?

Making the temperature controller faster, smoother, or tighter only makes it guard `-18°C` more stubbornly.
It still buys peak afternoon power to cancel afternoon heat leaks.
No tuning knob can save money when the controller is scored on the wrong goal — holding one fixed number instead of minimizing real electricity cost inside safe temperature walls.

## Why Does Pre-Cooling During Cheap Hours Keep Goods Safe During Peak Hours?

Frozen food and cold air inside insulated walls store thermal coldness directly in their physical mass.
When you run the compressors harder during cheap morning hours (`2.73 kW` average power), you pull room temperature down near `-20.5°C`.
Then when expensive afternoon peak hours begin, you throttle compressors back (`1.74 kW` average power) and let the insulated room coast gently upward toward `-16.1°C` without ever crossing the `-16°C` safety wall.

## Why Is a Wrong Short-Term Goal the True Physical Limit Here?

The bottleneck is **wrong short-term goal**.
Engineers replaced the true operational goal (*keep food safely inside `[-22°C, -16°C]` at lowest electricity cost*) with a lazy substitute (*hold `-18°C` constantly*).
Once the substitute goal took over, the software had zero reason to care about hourly electricity prices.

## Why Does Replacing One Fixed Target With Safe Temperature Walls and Live Prices Cut Cost Immediately?

Give the planner the real rule directly: look ahead across the next day's electricity tariff schedule, keep room temperature strictly between `-22°C` and `-16°C`, and minimize total dollars spent on compressor power.
The planner automatically shifts heavy cooling into cheap hours and coasts safely through expensive peak hours without ever risking the stored goods.

---

## Measured Before-and-After Proof

- **Fixed-target temperature controller:** Daily electricity bill was `$7.752`.
- **Price-aware planner inside safe walls:** Pre-cooled at `2.733 kW` and cut peak draw to `1.738 kW`. Daily power cost fell `10.13%` (`$7.752` to `$6.966`), staying inside `-20.5°C` to `-16.1°C`.

## What Exact Observation Would Prove This Explanation Wrong?

Run the same price-aware planner on a flat-tariff day where electricity costs the exact same price every hour.
If the planner still swings compressor power wildly up and down when prices never change, the cost rule or heat-leak model is broken.
