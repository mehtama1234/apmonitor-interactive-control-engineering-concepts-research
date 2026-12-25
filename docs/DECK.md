# Automatic Controllers Fail When People Tune Numbers Before Finding the Blocking Physical Limit

**Five-Slide Executive Summary Deck**
*Pulled directly from the 16 individually handcrafted essays in `docs/lessons/01-*.md` … `16-*.md`. For the full 14-slide conference keynote, see `docs/slides/CONTROL-OS-CONFERENCE-KEYNOTE-DECK.md`.*

---

## Slide 1 — Every Control Failure Across Sixteen Domains Bottoms Out in Six Physical Limits

- **Why do automatic controllers swing wildly or get turned off?** People adjust controller settings before finding which physical limit is blocking the machine.
- **Six physical limits govern every case:** missing test movement, missing or late readings, hard physical stops, waiting and travel time, two moves pulling together, and wrong short-term goals.
- **Grounded in sixteen handcrafted essays:** Every claim traces to `docs/lessons/01-*.md` … `16-*.md` and `data/exports/lab-verification-results.json`.
- **Presenter Note:** Start by emphasizing that every failure across tanks, furnaces, grids, chip chambers, insulin pumps, and vehicles bottoms out in one of six plain physical limits.

---

## Slide 2 — Planned Valve Steps, Wall Clamps, Early Sensors, and Live Pinning Fix Single-Unit Loops

- **Quiet daily tank logs (`01`):** Passive logs gave a backwards slope (`-0.4002` vs `+2.00`); planned steps recovered `+2.10` at low height and `+4.0969` (`1.95×`) at high height.
- **Valve at `100%` stop (`02`):** Pinning controller memory at the valve wall cut post-recovery surge `78.7%` (`22.24` to `4.746`) and total error `253.91` to `72.81`.
- **Early shock sensing (`03`):** Measuring incoming demand early with a fast inner flow valve cut peak error `0.349` to `0.0248` and total error `95.0%` (`10.761` to `0.5335`).
- **Emergency safety takeover (`04`):** Pinning a waiting safety controller to the live valve cut takeover delay `12.5s` to `0.3s` and time over the `80.0` ceiling `17.3s` to `0.0s`.
- **Presenter Note:** Highlight that none of these four fixes came from guessing controller numbers; each fix directly removed one physical bottleneck.

---

## Slide 3 — Flow Slowdowns, Coupled Pipes, Noisy Batches, and Hourly Prices Govern Multi-Step Plants

- **Pipe flow slowdown (`05`):** Exact delay cancellation cut error `21.85` to `11.71`, yet a `35%` flow slowdown spiked swings to `83.0%`; a calm delay-safe rule held `5.0%`.
- **Shared pipes & return loops (`06`):** Wrong pairing drifted to `20.99` error vs `0.001` matched; a `+15%` feed bump grew into a `+40.37%` circulating surge.
- **Noisy batch readings (`07`):** Blending `30%` per batch held lowest error (`0.5454`) with `3.9×` calmer moves than full `100%` single-batch jumps.
- **Cold-room power pricing (`08`):** Pre-cooling during cheap hours cut daily power cost `10.13%` (`$7.752` to `$6.966`) while staying safely inside `-20.5°C` to `-16.1°C`.
- **Presenter Note:** Point out how replacing one fixed temperature target with safe walls and live prices saved `10.1%` without adding a single piece of hardware.

---

## Slide 4 — Fast Sensors, Pipe-Wall Balancing, Slow Base Fuel, and Wear-Slope Tracking Protect Heavy Plants

- **Self-heating reactors (`09`):** Slowing cooling (`0.35`) ran away (`+50.16°C`). Fast strong cooling (`1.5`, `0.1s` lag) held `0.0°C`, while `1.4s` lag ran away (`+50.80°C`).
- **Fired-heater steel walls (`10`):** Balancing outside pipe walls (`1050°C` limit) cut spread `52.82°C` to `14.48°C` and raised safe furnace feed `+35.04%` (`158.17` to `213.6`).
- **Fast & slow furnace fuels (`11`):** Slow coke handoff cut fast-coal wall time `36.5h` to `5.75h`, final error `8.0°C` to `0.336°C`, and second-upset error `137.0` to `12.07`.
- **Chip-chamber wear slope (`12`):** Tracking both current offset and wear speed cut steady lag `+0.2623` to `-0.0011` and average wafer error `0.3699` to `0.2764`.
- **Presenter Note:** Emphasize that heavy industrial plants trip on real metal limits and multi-hour lags — never on neat textbook averages.

---

## Slide 5 — Emergency Reserves, Matched Spray Strength, Pending-Dose Counts, and Speed Scaling Save Lives and Grids

- **Grid battery reserves (`13`):** Profit-only trading dropped grid speed to `58.98 Hz` (`2.0 MWh` short, blackout trip). Locking a `25%` reserve held `59.88 Hz` (`0.0` short).
- **Heaters vs `9×` cold spray (`14`):** Scaling controller strength down `9×` on the cold-spray side cut violent heater-spray reversals from `9` down to `3`.
- **Pending insulin doses (`15`):** Counting insulin already active in the body cut dangerous low-sugar time (`< 70 mg/dL`) from `40.0` minutes down to `0.0` minutes (`96.35` min).
- **Highway steering speed (`16`):** Fixed steering swung `10.054 m` off path at `25 m/s`; dividing steering strength by forward speed held `0.00 m` error at highway speed.
- **Presenter Note:** Close by inviting the audience to read any of the sixteen full deep-why essays in `docs/lessons/` and run the disproof tests themselves.
