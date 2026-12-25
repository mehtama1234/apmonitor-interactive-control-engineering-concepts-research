# Control Engineering from First Principles: Plain-Language Course Handbook

**Source of Truth:** Pulled directly from the sixteen handcrafted first-principles essays in `docs/lessons/`.
**Prior Knowledge Assumed:** None. Every lesson starts from scratch in plain everyday words before any specialized name appears.
**Evidence Basis:** Every measured result matches the local Python simulations in `labs/` (`data/exports/lab-verification-results.json`).

---

## Every Automatic Machine Repeats Three Steps — And Fails When a Physical Limit Blocks Them

Every physical machine changes over time.
A heater warms a tank, a valve feeds a pipe, a battery supports a grid, and a steering wheel turns a car.
Control engineering asks one practical question: **how do we steer a moving physical system safely to a goal when the outside world keeps pushing it off course?**

Whenever a machine swings wildly, wastes energy, or crosses a safety limit, the cause is rarely mysterious.
Across twenty industrial domains, every failure traces back to **six basic physical limits**.

---

## Six Physical Limits Explain Every Control Failure Across Twenty Industrial Domains

1. **Missing Test Movement:** Quiet everyday logs hide how a machine responds when you move a valve on your own.
2. **Missing or Late Readings:** Slow lab checks, noisy gauges, or drifting estimates leave blind gaps while the machine keeps moving.
3. **Hard Physical Stops:** Valves stop at 0% or 100%, metal walls have heat ceilings, and backup rules cannot wait to unwind drifted memory.
4. **Waiting and Travel Time:** Fluid, heat, and sensor readings take real seconds or minutes to travel down a pipe before reaction starts.
5. **Two Moves Pulling Together:** Shared pipes, return loops, and rising vehicle speed couple independent actions into one growing wave.
6. **Wrong Short-Term Goal:** Holding one fixed target wastes energy, while chasing peak prices empties emergency reserves before an outage.

---

## Sixteen First-Principles Deep-Why Units Pulled Directly From Canonical Essays

### Unit 01: Quiet Operating Records Show the Backwards Direction Until You Make Planned Valve Steps
- **Core Limit:** Missing test movement.
- **Real Machine:** Water tank with an inlet valve at the top and a gravity drain at the bottom.
- **Plain Principle:** Look at what happens during normal automatic operation.
- **Deep Why Questions Answered (5):** *Why Do Quiet Daily Tank Records Give the Exact Backwards Answer?* · *Why Does Collecting Months of Extra Daily Records Fail to Fix the Backwards Slope?* · *Why Does the Tank's Own Physical Response Double When the Water Stands Higher?* · *Why Is Missing Test Movement the True Physical Limit Here?* · *Why Do Planned, Independent Valve Steps Recover the True Physics?*
- **Measured Result:** **Quiet automatic records:** Fitting a model to passive daily tank logs gave a backwards sensitivity of `-0.4002` instead of the true `+2.00`.
- **Measured Result:** **Planned independent steps at low water height:** Recovered `+2.10` (true physical value `+2.00`, settling time `4.0` units).
- **Measured Result:** **Planned independent steps at four-times water height:** Recovered `+4.0969` (true physical value `+4.00`, settling time `8.0` units — a `1.95×` real physical shift).
- **Disproof Test:** Make small, planned independent valve steps at two different water heights while recording valve position and tank level.
- **Full Handcrafted Essay:** `docs/lessons/01-quiet-records-hide-how-machines-move.md`

### Unit 02: Stopping Hidden Controller Memory at a 100% Valve Wall Cuts Post-Recovery Surges by 79%
- **Core Limit:** Hard physical stops.
- **Real Machine:** Flow pipe with a control valve that stops physically at 0% closed and 100% open.
- **Plain Principle:** Suppose upstream supply pressure drops for two minutes.
- **Deep Why Questions Answered (5):** *Why Does the Pipe Surge Wildly Past Target Right After a Supply Shortage Ends?* · *Why Does Weakening the Controller's Speed Fail to Prevent the Surge?* · *Why Can Software Commands Never Exceed What Metal Hardware Can Deliver?* · *Why Is a Hard Physical Stop the True Physical Limit Here?* · *Why Does Pinning Controller Memory to the Live Valve Position Break the Surge?*
- **Measured Result:** **Unprotected controller memory:** Internal memory climbed to `194.97` while the valve sat pinned at `100%`. Flow surged `22.24` units past target after recovery, leaving `253.91` total accumulated error.
- **Measured Result:** **Memory pinned at the valve wall:** Peak internal memory stayed at `84.33`. Post-recovery surge dropped `78.7%` down to `4.746`, and total accumulated error dropped from `253.91` to `72.81`.
- **Disproof Test:** Record the controller's internal memory alongside the physical valve position during a supply shortage.
- **Full Handcrafted Essay:** `docs/lessons/02-stopping-hidden-memory-at-valve-walls.md`

### Unit 03: Measuring Incoming Shocks Early Beats Waiting for Error to Reach the Main Tank
- **Core Limit:** Waiting and travel time.
- **Real Machine:** Large storage tank fed by an inlet pipe whose supply pressure and outlet demand shift suddenly.
- **Plain Principle:** A large tank holds a big volume of liquid.
- **Deep Why Questions Answered (5):** *Why Does One Controller Watching Only the Main Tank Always React Too Late?* · *Why Does Turning Up Controller Strength Make the Tank Swing Worse?* · *Why Do Upstream Pressure Swings and Outlet Demand Changes Enter at Different Physical Places?* · *Why Is Waiting and Travel Time the True Physical Limit Here?* · *Why Do an Early Demand Sensor and a Fast Inner Flow Valve Eliminate 95% of the Error?*
- **Measured Result:** **Single reactive level controller:** Peak tank level error reached `0.349`, and total accumulated error reached `10.761`.
- **Measured Result:** **Early demand sensing plus fast inner flow valve:** Peak level error dropped from `0.349` to `0.0248`. Total accumulated error dropped by `95.0%` (`10.761` down to `0.5335`).
- **Disproof Test:** Keep the fast inner flow valve running, but disconnect the early outlet-demand reading during a downstream demand step.
- **Full Handcrafted Essay:** `docs/lessons/03-blocking-shocks-before-they-arrive.md`

### Unit 04: Keeping a Waiting Safety Controller Pinned to the Live Valve Cuts Takeover Delay From 12.5s to 0.3s
- **Core Limit:** Hard physical stops.
- **Real Machine:** Pressurized gas vessel where one shared valve serves both a normal flow controller and a backup pressure-safety controller.
- **Plain Principle:** During normal operation, vessel pressure stays safely below the `80.0` limit.
- **Deep Why Questions Answered (5):** *Why Does the Backup Safety Controller Sit Frozen for Over Twelve Seconds During a Pressure Spike?* · *Why Does Lowering the Safety Alarm Number Fail to Fix the Slow Takeover?* · *Why Is Gas Pressure Rising Inside the Vessel While the Valve Stays Open?* · *Why Is a Hard Physical Stop the True Physical Limit Here?* · *Why Does Pinning the Waiting Controller's Memory to the Live Valve Position Fix Takeover Instantly?*
- **Measured Result:** **Unpinned waiting safety controller:** Takeover took `12.5` seconds. Vessel pressure surged to `95.19` and stayed above the `80.0` safety ceiling for `17.3` seconds.
- **Measured Result:** **Waiting controller pinned to live valve position:** Takeover dropped to `0.3` seconds. Peak pressure stopped at `75.99`, with `0.0` seconds above the `80.0` safety ceiling.
- **Disproof Test:** Pin the idle safety controller's internal memory directly to the measured live valve position and trigger a controlled pressure test.
- **Full Handcrafted Essay:** `docs/lessons/04-safe-emergency-takeovers-without-delay.md`

### Unit 05: Exact Delay Cancellation Breaks Into Violent Swings the Moment Pipe Flow Slows Down
- **Core Limit:** Waiting and travel time.
- **Real Machine:** Long hot-water pipe with a mixer valve at the entrance and a temperature sensor far downstream.
- **Plain Principle:** To beat the long waiting gap, engineers often build an internal software copy of the pipe.
- **Deep Why Questions Answered (5):** *Why Does a Fast Delay Predictor Suddenly Swing Wildly When Plant Throughput Slows Down?* · *Why Can Pushing Harder After a Missed Arrival Never Erase Real Pipe Travel Time?* · *Why Does Travel Time Change Automatically Whenever Flow Rate Changes?* · *Why Is Waiting and Travel Time the True Physical Limit Here?* · *Why Must a Controller Either Track Live Flow Speed or Slow Down to Match the Longest Wait?*
- **Measured Result:** **Calm delay-safe controller:** Total accumulated error was `21.849` with a tiny `5.04%` swing past target (`0.0504`).
- **Measured Result:** **Delay predictor with exact flow clock:** Cut total error nearly in half (`11.714`) with `5.25%` swing (`0.0525`).
- **Measured Result:** **Same delay predictor after a `35%` flow slowdown:** Swings exploded to `83.02%` past target (`0.8302`) and total error jumped to `32.151` — far worse than the calm delay-safe controller.
- **Disproof Test:** Slow the pipe flow rate by `35%` without updating the predictor's stored delay time.
- **Full Handcrafted Essay:** `docs/lessons/05-why-delay-predictors-break-when-flow-slows.md`

### Unit 06: Wrong Valve Pairing Turns Two Calm Controllers Into a Tug-of-War and Return Pipes Multiply Surges
- **Core Limit:** Two moves pulling on the same machine.
- **Real Machine:** Two-valve mixing unit paired with a downstream chemical reactor that sends unreacted material back through a return pipe.
- **Plain Principle:** Suppose an engineer assigns Valve 1 to hold Output 1, and Valve 2 to hold Output 2.
- **Deep Why Questions Answered (5):** *Why Do Two Individually Stable Controllers Fight Each Other Until Both Drift Away?* · *Why Does Slowing Down Both Controllers Fail to Stop a Wrong-Pairing Tug-of-War?* · *Why Does a Small 15% Fresh-Feed Bump Grow Into a 40% Surge Inside a Return Pipe?* · *Why Is Two Moves Pulling on the Same Machine the True Physical Limit Here?* · *Why Do Matched Valve Pairing and Fixed Total-Flow Rules Calm the Whole Plant?*
- **Measured Result:** **Wrong valve pairing (`-0.3333` interaction factor):** Turning both controllers on caused steady divergence, ending at `20.9948` error.
- **Measured Result:** **Matched valve pairing (`+1.3333` interaction factor):** Both outputs settled cleanly to target with `0.001` final error.
- **Measured Result:** **Return-pipe surge:** A `+15%` fresh-feed step multiplied through the return loop into a `+40.37%` circulating flow surge.
- **Disproof Test:** Flip the two valve assignments so each controller drives its matched positive-sign output while keeping the same controller speeds.
- **Full Handcrafted Essay:** `docs/lessons/06-matched-valve-pairing-and-recycle-waves.md`

### Unit 07: Chasing Every Noisy End-of-Batch Reading Doubles Recipe Swings Instead of Holding Quality Steady
- **Core Limit:** Missing or late readings.
- **Real Machine:** Batch manufacturing chamber where quality is measured once after each finished run.
- **Plain Principle:** Suppose your finished batch measures `+0.8` units above target.
- **Deep Why Questions Answered (5):** *Why Does Correcting 100% of Each Batch's Error Make the Next Batch Worse?* · *Why Does Ignoring Lab Readings Completely Also Fail Over Dozens of Batches?* · *Why Are Slow Wear and Random Jitter Impossible to Separate From One Single Reading?* · *Why Is Missing or Late Readings the True Physical Limit Here?* · *Why Does Taking Small Weighted Steps (30% Per Run) Beat Both Doing Nothing and Full Correction?*
- **Measured Result:** **Leaving the recipe frozen (`0%` update):** Chamber wear dragged average error all the way out to `3.8548`.
- **Measured Result:** **Correcting `100%` after every run:** Chased gauge jitter, leaving higher error (`0.6441`) and violent average recipe swings of `0.5094` per batch.
- **Measured Result:** **Small `30%` weighted steps:** Achieved the lowest error (`0.5454`) with `3.9×` calmer recipe moves (`0.129` average move per batch).
- **Disproof Test:** Switch the update weight from `100%` down to `30%` on a chamber with noisy end-of-batch gauges.
- **Full Handcrafted Essay:** `docs/lessons/07-calm-weighted-steps-beat-noise-chasing.md`

### Unit 08: Holding One Fixed Temperature Wastes Money When Electricity Prices Change Every Hour
- **Core Limit:** Wrong short-term goal.
- **Real Machine:** Insulated cold-storage warehouse whose cooling compressors face cheap off-peak and expensive peak electricity hours.
- **Plain Principle:** A traditional controller is given one rigid instruction: hold the room at `-18°C` every single minute of the day.
- **Deep Why Questions Answered (5):** *Why Does a Perfectly Tuned Temperature Controller Still Waste Over 10% on Daily Power Bills?* · *Why Can Tuning the Temperature Loop Tighter Never Save a Single Dollar?* · *Why Does Pre-Cooling During Cheap Hours Keep Goods Safe During Peak Hours?* · *Why Is a Wrong Short-Term Goal the True Physical Limit Here?* · *Why Does Replacing One Fixed Target With Safe Temperature Walls and Live Prices Cut Cost Immediately?*
- **Measured Result:** **Fixed-target temperature controller:** Daily electricity bill was `$7.752`.
- **Measured Result:** **Price-aware planner inside safe walls:** Pre-cooled at `2.733 kW` and cut peak draw to `1.738 kW`. Daily power cost fell `10.13%` (`$7.752` to `$6.966`), staying inside `-20.5°C` to `-16.1°C`.
- **Disproof Test:** Run the same price-aware planner on a flat-tariff day where electricity costs the exact same price every hour.
- **Full Handcrafted Essay:** `docs/lessons/08-pre-cooling-during-cheap-power-hours.md`

### Unit 09: Turning Down a Controller on a Self-Heating Reactor Causes Thermal Runaway Instead of Calm
- **Core Limit:** Waiting and travel time.
- **Real Machine:** Chemical reactor whose reaction generates more heat the hotter it gets, surrounded by a cooling jacket.
- **Plain Principle:** On ordinary stable machines — like a home thermostat or a simple water tank — slowing a controller down makes the machine calmer and safer.
- **Deep Why Questions Answered (5):** *Why Does "Playing It Safe" by Slowing Down the Cooling Controller Trigger a Runaway?* · *Why Does Adding Just 1.4 Seconds of Sensor Wait Break Even a Strong Cooler?* · *Why Is There Both a Floor on Controller Strength and a Ceiling on Wait Time?* · *Why Is Waiting and Travel Time the True Physical Limit Here?* · *Why Do Fast Sensors and Strong, Immediate Cooling Hold the Reactor Calmly on Target?*
- **Measured Result:** **Too gentle (`0.35` strength, below `0.5` self-heating rate):** Triggered thermal runaway with `+50.16°C` peak deviation.
- **Measured Result:** **Strong cooling (`1.5` strength) with fast `0.1s` sensor:** Held stable with `0.0°C` final deviation and zero runaway.
- **Measured Result:** **Same strong cooling (`1.5` strength) with `1.4s` sensor delay:** Broke back into thermal runaway with `+50.80°C` peak deviation.
- **Disproof Test:** Keep cooling strength at `1.5` and deliberately increase sensor reading lag from `0.1s` to `1.4s` on the simulated reactor.
- **Full Handcrafted Essay:** `docs/lessons/09-why-self-heating-reactors-cannot-run-slowly.md`

### Unit 10: Balancing True Pipe-Wall Heat Instead of Equal Outlet Temperatures Recovers 35% More Safe Furnace Feed
- **Core Limit:** Hard physical stops.
- **Real Machine:** Four-pass fired refinery furnace where one heating tube has thick carbon crust built up inside its steel wall.
- **Plain Principle:** Most refinery furnaces start with a neat-sounding rule: adjust the four pass valves until oil leaving all four pipes has the exact same exit temperature.
- **Deep Why Questions Answered (5):** *Why Does Forcing All Four Pipe Exits to the Exact Same Oil Temperature Overheat One Steel Wall?* · *Why Does Turning Up Furnace Burners Make the Bottleneck Worse Instead of Raising Output?* · *Why Does Sending More Oil Through the Crusted Pipe Cool Its Steel Wall?* · *Why Is a Hard Physical Stop the True Physical Limit Here?* · *Why Does Balancing All Four Pipe Walls Equalize Safety Margin and Recover 35% Safe Throughput?*
- **Measured Result:** **Equal exit-oil temperature rule:** Left a `52.82°C` spread across the four steel walls and capped total safe feed at `158.17` when the crusted tube hit `1050°C`.
- **Measured Result:** **Wall-temperature balancing rule:** Shifted `27.65%` feed to the crusted pipe and cut wall spread to `14.48°C`. Safe furnace feed rose from `158.17` to `213.6` (`+35.04%`).
- **Disproof Test:** Shift extra oil flow into the hottest crusted pipe while holding total burner fire constant.
- **Full Handcrafted Essay:** `docs/lessons/10-balancing-true-wall-heat-in-fired-heaters.md`

### Unit 11: Letting Slow Base Fuel Carry Steady Load Keeps Fast Fuel Off Its Stops for Sudden Shocks
- **Core Limit:** Hard physical stops and multi-hour wait time.
- **Real Machine:** Iron blast furnace fed by fast powdered coal injection at the bottom and slow solid coke loaded at the top.
- **Plain Principle:** When raw ore arrives wetter or colder than expected, hearth temperature starts falling.
- **Deep Why Questions Answered (5):** *Why Does Using Fast Coal Alone Leave the Furnace Defenseless Against a Second Cold Shock?* · *Why Does Retuning the Fast Coal Controller Never Create Extra Capacity?* · *Why Can Slow Top Coke Not Replace Fast Coal Completely?* · *Why Is Missing Spare Range at a Hard Stop the True Physical Limit Here?* · *Why Does Gradually Handing Steady Load From Fast Coal to Slow Coke Protect Both Upset and Economy?*
- **Measured Result:** **Fast coal alone:** Pinned at its `+10` maximum stop for `36.5` hours, left `8.0°C` permanent hearth error, and suffered `137.0` error on the second cold shock.
- **Measured Result:** **Fast coal centered by slow coke:** Cut pinned time to `5.75` hours and centered coal at `-0.328`. Final error dropped to `0.336°C`, and second-upset error fell from `137.0` to `12.07`.
- **Disproof Test:** Track how many hours per week fast coal sits above `90%` or below `10%` after turning on slow coke handoff.
- **Full Handcrafted Essay:** `docs/lessons/11-keeping-fast-fuels-centered-with-slow-base-load.md`

### Unit 12: Tracking Only Current Position Leaves a Permanent Lag Behind Steady Chip-Chamber Wear
- **Core Limit:** Missing or late readings.
- **Real Machine:** Semiconductor wafer etch chamber whose etch rate drifts steadily by `+0.08` every wafer between rare lab inspections.
- **Plain Principle:** In Lesson 07, blending `30%` of each new wafer reading into a running average beat random gauge noise cleanly.
- **Deep Why Questions Answered (5):** *Why Does a Standard Running-Average Filter Always Trail Permanently Behind Steady Chamber Wear?* · *Why Does Raising the Blending Weight Higher Fail to Solve Both Lag and Noise?* · *Why Do Direct Physical Checks Still Matter Right After a Chamber Cleaning?* · *Why Is Missing or Late Readings the True Physical Limit Here?* · *Why Does Tracking Both Current Position and Wear Speed Erase the Permanent Lag?*
- **Measured Result:** **Single running average (position only):** Left a permanent bias of `+0.2623` (theoretical lag `+0.2667`) and average wafer error (`RMSE`) of `0.3699`.
- **Measured Result:** **Two-part tracker (position plus wear speed):** Cut permanent bias from `+0.2623` down to `-0.0011` and lowered average wafer error from `0.3699` to `0.2764`.
- **Disproof Test:** Compare the average error across `100` consecutive wafers under steady wear using position-only tracking versus position-plus-speed tracking.
- **Full Handcrafted Essay:** `docs/lessons/12-tracking-both-offset-and-wear-slope-in-chip-fabs.md`

### Unit 13: Selling Every Last Megawatt During Peak Prices Empties the Battery Right Before a Grid Outage
- **Core Limit:** Wrong short-term goal.
- **Real Machine:** Utility-scale grid battery earning revenue from hourly electricity prices while backing up a 60-cycle-per-second power grid.
- **Plain Principle:** Suppose an energy trading optimizer is given one clean financial objective: buy cheap electricity overnight, and sell every stored megawatt during expensive evening peak hours to maximize daily dollar revenue.
- **Deep Why Questions Answered (5):** *Why Does a Profit-Maximizing Battery Dispatch Algorithm Leave the Grid Exposed to a Blackout?* · *Why Does Training a Smarter Price Forecaster Never Prevent the Outage?* · *Why Does a Power Grid Need Physical Stored Energy Waiting Before an Outage Happens?* · *Why Is a Wrong Short-Term Goal the True Physical Limit Here?* · *Why Does Locking a Hard 25% Emergency Reserve Band Hold Grid Speed Safe During a Generator Trip?*
- **Measured Result:** **Profit-only dispatch (zero reserve floor):** Earned `$1,027.50`, but suffered a `2.0 MWh` shortfall during the hour-19 outage, dropping grid speed to `58.98 Hz` and tripping blackout relays.
- **Measured Result:** **Hard `25%` emergency reserve band:** Earned `$727.50`, delivered `0.0 MWh` shortfall, and held grid speed safely at `59.88 Hz` with zero blackout trips.
- **Disproof Test:** Lock a `25%` reserve band on the battery and trigger the same hour-19 generator shutdown.
- **Full Handcrafted Essay:** `docs/lessons/13-holding-emergency-battery-reserves-during-price-chasing.md`

### Unit 14: One Fixed Controller Strength Makes a 9x Stronger Cold Spray Fight Electric Heaters Back and Forth
- **Core Limit:** Hard physical stops and mismatched hardware strength.
- **Real Machine:** Pressurized steam-water tank using gentle electric heaters to raise pressure and a powerful cold-water spray to drop pressure.
- **Plain Principle:** A standard single-gain controller uses the exact same correction strength whether pressure is too high or too low.
- **Deep Why Questions Answered (5):** *Why Does One Standard Controller Make Heaters and Cold Spray Ping-Pong Back and Forth Nine Times?* · *Why Does Turning Down One Shared Gain for Both Sides Fail to Fix the Mismatch?* · *Why Does Collapsing Steam With Cold Water Move Pressure Nine Times Faster Than Boiling Water?* · *Why Is Hardware Asymmetry and Physical Limits the True Physical Limit Here?* · *Why Does Scaling Controller Strength Down by 9x Only on the Cold-Spray Side Cut Reversals by Two-Thirds?*
- **Measured Result:** **One shared strength across a `9:1` spray-to-heater mismatch:** Triggered `9` back-and-forth heater-spray reversals (`4.017` total error, `0.597` bar undershoot).
- **Measured Result:** **Strength scaled to match the `9:1` ratio:** Cut violent reversals from `9` down to `3`. Recovery slowed (`14.854` total error, `1.577` bar dip) in exchange for `3×` fewer thermal shocks.
- **Disproof Test:** Scale controller strength down by `9×` on the cold-spray side during a pressure step test.
- **Full Handcrafted Essay:** `docs/lessons/14-matching-unequal-heating-and-cooling-power.md`

### Unit 15: Stacking Fresh Insulin While Earlier Doses Are Still Active Crashes Blood Sugar Into Danger
- **Core Limit:** Missing or late readings paired with one-sided safety risk.
- **Real Machine:** Automated insulin pump dosing a person after a meal whose body absorbs insulin over hours and responds `3.2×` more strongly than average.
- **Plain Principle:** Right after a meal, food digests quickly and blood sugar rises.
- **Deep Why Questions Answered (5):** *Why Does a Naive Automatic Pump Crash Blood Sugar After a Normal Meal?* · *Why Can Waiting for Low Blood Sugar Before Stopping Insulin Never Prevent the Crash?* · *Why Is Treating Too-High and Too-Low Errors Equally Dangerous in Biology?* · *Why Is Missing Pending-Dose Information the True Physical Limit Here?* · *Why Does Tracking Active Insulin on Board Cut Dangerous Low-Sugar Time From 40 Minutes to Zero?*
- **Measured Result:** **Naive pump ignoring pending insulin (`3.2×` sensitive person):** Pushed `40.47` total insulin units, crashed blood sugar to `68.76 mg/dL`, and spent `40.0` minutes in dangerous hypoglycemia (`< 70 mg/dL`).
- **Measured Result:** **Pending-insulin-aware asymmetric pump:** Pushed `22.07` total insulin units, held minimum blood sugar at `96.35 mg/dL`, and achieved `0.0` minutes of hypoglycemia.
- **Disproof Test:** Enable pending-insulin accounting on the `3.2×` insulin-sensitive meal test.
- **Full Handcrafted Essay:** `docs/lessons/15-counting-pending-insulin-before-adding-more.md`

### Unit 16: Fixed Steering That Feels Smooth in a Parking Lot Whipsaws Violently at Highway Speed
- **Core Limit:** Two moves pulling together (forward speed multiplying steering force).
- **Real Machine:** Self-driving vehicle tracking a lane center from slow parking speed (`5 m/s`) up to highway speed (`25 m/s`).
- **Plain Principle:** Suppose an engineer writes one simple fixed rule: for every meter the car drifts right of center, turn the front wheels left by a fixed angle.
- **Deep Why Questions Answered (5):** *Why Does a Steering Rule That Tracks Smoothly at 5 m/s Swing 10 Meters Off the Road at 25 m/s?* · *Why Does Just Making the Fixed Steering Weak Enough for Highway Speed Break Parking-Lot Driving?* · *Why Does Forward Speed Physically Multiply How Fast a Tire Pulls a Car Sideways?* · *Why Is Speed-Multiplied Motion Coupling the True Physical Limit Here?* · *Why Does Dividing Steering Strength by Forward Speed Keep the Car Calm at Every Speed?*
- **Measured Result:** **Fixed steering rule:** Tracked smoothly at `5 m/s` (`0.0025` meters final error), yet diverged violently at `25 m/s`, swinging `10.054` meters off path.
- **Measured Result:** **Speed-scaled steering rule:** Converged cleanly at both `5 m/s` (`0.0002` meters final error) and `25 m/s` (`0.00` meters final error, `0.729` total path error).
- **Disproof Test:** Keep the speed-scaled steering rule active and test the vehicle at both `5 m/s` and `25 m/s` from the same `1`-meter sideways offset.
- **Full Handcrafted Essay:** `docs/lessons/16-scaling-steering-strength-with-forward-speed.md`

---

## Verify Every Physical Claim Live With Sliders, Diagnostic Exams, and Read-Only Tools

1. **Read any full handcrafted essay** in `docs/lessons/` or on `/learn` and walk through all five deep why questions.
2. **Test the physics live** using the interactive sliders on `/projects` or run `python3 labs/run_all_labs.py --no-write` locally.
3. **Check your judgment** on eight unseen plant cases on `/assessment`.
4. **Inspect the read-only software** on `/platform` and `/studio` — every check reads plant records with zero valve-write commands.
