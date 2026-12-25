# Sixteen Physical Limits Mapped Into Four Read-Only Plant Workspaces

This table connects all sixteen handcrafted first-principles essays (`docs/lessons/`) and the six physical limits into four read-only workspaces inside one shared Plant Case.
All sixteen computer tests are repeatable simulations of declared physical models. They do not claim live-plant performance, safety approval, or dollar savings before a site-approved trial.
The [platform north star](PLATFORM-NORTH-STAR.md) defines the safety rule: every workspace feeds evidence into one read-only Plant Case, and no workspace can move a real valve.

| # | Handcrafted Essay (`docs/lessons/`) | Physical Limit | What Goes Wrong on Real Plants | Plain-Language Physical Fix | Case Workspace |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 01 | [Quiet Operating Records](../docs/lessons/01-quiet-records-hide-how-machines-move.md) | Missing test movement | Quiet daily logs show the backwards valve direction | Planned independent valve steps at two heights | **01 Loop Doctor** |
| 02 | [Valve-Wall Memory](../docs/lessons/02-stopping-hidden-memory-at-valve-walls.md) | Hard physical stops | Hidden controller memory piles up past 100% open | Pin controller memory to the live valve stop | **01 Loop Doctor** |
| 03 | [Early Shock Blocking](../docs/lessons/03-blocking-shocks-before-they-arrive.md) | Waiting and travel time | One main-tank loop reacts after the shock arrives | Measure demand early plus fast inner flow valve | **01 Loop Doctor** |
| 04 | [Emergency Takeovers](../docs/lessons/04-safe-emergency-takeovers-without-delay.md) | Hard physical stops | Waiting safety controller drifts and wakes 12.5s late | Pin waiting safety memory to the live valve | **02 Safety Shield** |
| 05 | [Pipe Flow Slowdown](../docs/lessons/05-why-delay-predictors-break-when-flow-slows.md) | Waiting and travel time | Fast delay predictor swings wildly when flow slows 35% | Track live flow speed or use a delay-safe speed | **03 Economic Twin** |
| 06 | [Valve Pairing & Return Loops](../docs/lessons/06-matched-valve-pairing-and-recycle-waves.md) | Two moves pulling together | Mismatched loops fight and return pipes triple bumps | Pair valves on positive sign and hold total flow | **01 Loop Doctor** |
| 07 | [Noisy Batch Readings](../docs/lessons/07-calm-weighted-steps-beat-noise-chasing.md) | Missing or late readings | Full single-batch updates chase random gauge jitter | Blend 30% of each new reading to average noise | **04 Drift Guardian** |
| 08 | [Cold-Room Power Pricing](../docs/lessons/08-pre-cooling-during-cheap-power-hours.md) | Wrong short-term goal | Holding one rigid temperature buys peak-price power | Pre-cool in cheap hours inside safe temperature walls | **03 Economic Twin** |
| 09 | [Self-Heating Reactors](../docs/lessons/09-why-self-heating-reactors-cannot-run-slowly.md) | Waiting and travel time | Slowing the cooler or adding 1.4s lag causes runaway | Keep cooling above self-heating rate with fast sensors | **02 Safety Shield** |
| 10 | [Fired-Heater Pipe Walls](../docs/lessons/10-balancing-true-wall-heat-in-fired-heaters.md) | Hard physical stops | Equal exit oil rules overheat crusted steel pipes early | Balance outside pipe-wall heat directly across passes | **02 Safety Shield** |
| 11 | [Fast & Slow Furnace Fuels](../docs/lessons/11-keeping-fast-fuels-centered-with-slow-base-load.md) | Hard stops & multi-hour wait | Fast coal stays pinned at 100% for hours against shocks | Hand steady heat to slow coke so fast coal stays centered | **01 Loop Doctor** |
| 12 | [Chip-Chamber Wear Slope](../docs/lessons/12-tracking-both-offset-and-wear-slope-in-chip-fabs.md) | Missing or late readings | Position-only averages trail steadily behind wall wear | Track both current offset and per-wafer wear speed | **04 Drift Guardian** |
| 13 | [Grid Battery Reserves](../docs/lessons/13-holding-emergency-battery-reserves-during-price-chasing.md) | Wrong short-term goal | Selling every megawatt at peak empties outage backup | Lock a hard 25% emergency reserve floor off the market | **03 Economic Twin** |
| 14 | [Heaters vs Cold Spray](../docs/lessons/14-matching-unequal-heating-and-cooling-power.md) | Hard stops & 9:1 mismatch | One shared gain makes 9x cold spray fight heaters | Scale controller strength down 9x on the spray side | **02 Safety Shield** |
| 15 | [Pending Insulin Doses](../docs/lessons/15-counting-pending-insulin-before-adding-more.md) | Missing state & one-sided risk | Stacking doses during meal spikes crashes blood sugar | Count active pending insulin before adding a new dose | **02 Safety Shield** |
| 16 | [Highway Steering Speed](../docs/lessons/16-scaling-steering-strength-with-forward-speed.md) | Two moves pulling together | Fixed parking-lot steering whipsaws at highway speed | Divide steering strength directly by forward speed | **03 Economic Twin** |

## Pinned Source Files

Each row above traces back to our verified local files (`inspection_scope: selected_sections_read`).

| source | source_sha256 | inspection_scope | Use |
| --- | --- | --- | --- |
| `vision/PLATFORM-NORTH-STAR.md` | `2b345cb8f8131ce492903bff8ef209e0466579135b2c19d6cb9a0a9095a352a8` | `selected_sections_read` | Read-only scope, shared Plant Case, and safety boundary. |
| `data/exports/lab-verification-results.json` | `a286eb133eda85950c5bff26571bbf1c70930cb8abf86a47d0fa72ad994f04b4` | `selected_sections_read` | Verified simulation outcomes across all sixteen lessons. |
| `analysis/findings/by-taxonomy/theme-subtheme-matrix.md` | `bf29d7cc0ec17ee6cfe1655cd9c4d2011657e9dd0117c2ac668c3c570f006679` | `selected_sections_read` | Research theme and topic grouping. |
| `analysis/findings/by-taxonomy/fundamental-limits-map.md` | `abf8c3392cd31ef65088c03182b9461f6d376c3c39d7fb9d49a7d62676b7c040` | `selected_sections_read` | Six fundamental physical limit groupings. |
