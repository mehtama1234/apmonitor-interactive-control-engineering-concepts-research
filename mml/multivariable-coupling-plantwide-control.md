# Why does tightening one valve flood the next unit and set off a plantwide snowball?

> Why does tightening one valve in a connected plant make another loop fight back and flood the line?

## The Core Answer

In a linked plant, one valve's move crosses over into another sensor, so a bad pair makes two controllers fight each other. When leftover flow circles back in a recycle loop, a small feed bump can multiply and flood the unit. Choosing the right pair and locking one flow in the loop stops the fighting.

## Five Steps Down to the Root Limit (Waiting Or Movement)
1. **What changed:** Engineers use Relative Gain Array (RGA) pairing, decouplers or multivariable MPC, and Skogestad's top-down/bottom-up inventory structure instead of ad-hoc local valve pairings.
2. **Why it helps:** Pairing on positive RGA elements close to one prevents closing a second loop from flipping the first loop's sign, while fixing one stream inside a recycle loop breaks mass-circulation amplification.
3. **Why that matters:** Eliminates cross-loop fighting and recycle snowballs governed by waiting_or_movement of coupled mass and energy flows across units.
4. **Concrete picture:** Two people holding opposite sides of a heavy tray who each tilt to fix the other's lean will spill the water unless they coordinate or assign clear roles.
5. **What would disprove it:** If a 2x2 plant paired on negative RGA elements remains stable when both loops are closed and when either loop is switched to manual, this explanation fails.

## Where This Applies — and Where It Stops
- **Familiar situation:** Two people in a house with one shared water heater adjusting hot taps in separate bathrooms at the same time, each reacting to the pressure drop caused by the other.
- **Where this stops matching:** Two showers only share a supply pipe; a chemical plant also has a material recycle loop where unconverted mass circles back around and compounds into a runaway flow snowball.
- **Boundary / counterexample:** Steady-state RGA alone can miss high-frequency dynamic interactions, and static decouplers lose accuracy when nonlinear plant gains shift.
- **Transfer check:** A greenhouse climate system uses a roof vent and a misting pump to control both temperature and humidity. When both loops run together, temperature drifts upward while the vent closes and humidity spikes. *Predict what pairing error caused the reversal and name the matrix check that catches it before startup.*
  - *Strong answer:* Identifies a negative-RGA pairing where closing the humidity loop flips the effective gain sign of the temperature loop, and names computing the RGA (or deploying a 2x2 decoupler/MPC) to select a positive pairing.
  - *Common misconception:* Assumes the misting pump is broken or needs a larger proportional gain.

## Technical Terms & Sources
- **Technical terms:** **Relative Gain Array (RGA)** (a grid comparing each valve's solo effect to its effect when all other loops are closed), **Decoupler** (a cross-link that cancels one valve's unwanted push on the neighboring output), **Recycle Snowball Effect** (a small feed change multiplying around an uncontrolled recycle loop until a column floods), **Throughput Manipulator (TPM)** (the single chosen valve that sets overall production rate while inventories radiate away from it)
- **Source:** `research/deep-surveys/multivariable-coupling-plantwide-control.md` (SHA-256: `f863ff8bf10d6b12…`)
- **Scope limits:** RGA pairing rules do not replace dynamic simulation when strong dead times or right-half-plane transmission zeros exist in the multivariable transfer matrix.

*Draft under human review.*
