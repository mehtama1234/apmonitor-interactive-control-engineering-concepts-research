# Volume v07-nonlinear-stabilization

Source URL: https://apmonitor.com/apps/books/v07-nonlinear-stabilization/

---

Nonlinear Dynamics, Oscillations, and Stabilization — Interactive Control Engineering, Volume 7 
Apps / Books / Volume 7 

Control technology · Volume 7 
Nonlinear Dynamics, Oscillations, and Stabilization 
Plants that will not stay put without control 
Some plants are unstable, some ring, and some change character as they move. Thirteen plants, from a reactor at its ignition point to a double pendulum, show how to analyze them and hold them steady. Series Interactive Control Engineering: Principles and Applications, Volume 7 of 20 Editor John D. Hedengren Publisher Advanced Process Solutions, LLC, 2026 Pages 405 Lectures slides for every chapter, 10 to 15 minutes each, with a speaker script 
Read online Download whole volume (8.5 MB) Cite this volume 
Contents 

1 
📖 

Introduction: Stabilizing Unstable and Oscillating Plants 
pages 1–21 · worked solutions at the end · lecture: 13 slides, 13 min 
Read Slides Solutions Download (414 kB) Cite 

2 
⚗️ 

Exothermic Reactor Simulator for Temperature Control Across an Ignition Boundary 
Stirred Reactor Control Studio · pages 22–52 · worked solutions at the end · lecture: 14 slides, 13.5 min 
Heat generation in an exothermic reactor grows exponentially with temperature while jacket cooling grows only linearly, so the default setpoint is open-loop unstable and a jacket change of a few kelvin can ignite the vessel. How large a setpoint move can one fixed PI tuning make before the reactor runs past its alarm, and what does a predictive controller built on the linearized balances add? 
Open app Read Slides Solutions Download (725 kB) Cite 

3 
🌀 

Aeropendulum Simulator in Which the Setpoint Chooses the Plant 
Aeropendulum Angle Control · pages 53–76 · worked solutions at the end · lecture: 14 slides, 13.5 min 
Gravity gives a propeller arm a stiffness Gθ that is positive below horizontal, zero at it and negative above it, so the setpoint decides whether the plant is a pendulum, an integrator or an unstable equilibrium. What can a PID tuned at one angle do at another, and which remedy repairs which failure? 
Open app Read Slides Solutions Download (629 kB) Cite 

4 
🛞 

Anti-Lock Braking at the Friction Peak Where the Process Gain Changes Sign 
Anti-Lock Braking System · pages 77–106 · worked solutions at the end · lecture: 14 slides, 13.5 min 
A braked tire delivers its largest force at an intermediate slip, and past that slip more brake torque gives less force, so the process gain changes sign at the setpoint an anti-lock loop wants. How well can a fixed-gain PI loop hold slip at that peak when the road surface, and with it the peak, changes without warning? 
Open app Read Slides Solutions Download (825 kB) Cite 

5 
⚖️ 

A Desktop Ball and Beam Whose Only Damping Comes From the Controller 
Ball and Beam Balance · pages 107–130 · worked solutions at the end · lecture: 14 slides, 13.5 min 
A ball on a tilting beam is two integrators with almost no friction, so a level beam leaves the ball rolling and a loop that knows only the position cannot hold it still. Where does the damping come from, and how much of it do the servo's lag, the sensor's noise, a camera's delay, a slow inner loop and an angle limit take away? 
Open app Read Slides Solutions Download (750 kB) Cite 

6 
🧲 

Magnetic Suspension Virtual Laboratory to Teach Control of Unstable Systems 
Magnetic Levitation · pages 131–157 · worked solutions at the end · lecture: 14 slides, 13.5 min 
A steel ball below an electromagnet has an equilibrium at every gap and none is stable, so even the exact balancing current loses it. Which terms of a PID hold the ball, how large must each be, and what bounds the gain from above? 
Open app Read Slides Solutions Download (741 kB) Cite 

7 
🧹 

Inverted Pendulum Simulator for Balancing a Pole Without Losing the Cart 
Inverted Pendulum on a Cart · pages 158–187 · worked solutions at the end · lecture: 14 slides, 13.5 min 
One motor pushes the cart, and the pole responds only to its acceleration, so stopping the fall and keeping the cart on a finite rail share one input. Which loops hold the pole without losing the cart, and which gains, delays and pole changes defeat them? 
Open app Read Slides Solutions Download (709 kB) Cite 

8 
🤹 

Double Inverted Pendulum Simulator for Model-Based Balance and Computed Swing-Up 
Double Inverted Pendulum on a Cart · pages 188–216 · worked solutions at the end · lecture: 14 slides, 13.5 min 
Two rods stand on a cart that one motor pushes, and the faster of their two unstable modes is too quick for a hand to hold. What must a stabilizing law know and do that single loops cannot, and what fails when each of those requirements is taken away? 
Open app Read Slides Solutions Download (786 kB) Cite 

9 
🚲 

A Riderless Benchmark Bicycle That Rides Itself Only Between Two Speeds 
Riderless Bicycle Balance · pages 217–240 · worked solutions at the end · lecture: 14 slides, 13.5 min 
A riderless bicycle falls below 4.29 m/s, rides itself up to 6.02 m/s and slowly tips over above it. What does a speed-dependent plant ask of a lean loop, a schedule, a regulator, a rider and a path loop, and at what speed does no controller help? 
Open app Read Slides Solutions Download (719 kB) Cite 

10 
💨 

Holding a Drifting Car at an Unstable Equilibrium With Steer and Throttle 
Autonomous Drifting · pages 241–262 · worked solutions at the end · lecture: 14 slides, 13.5 min 
A rear-drive car can circle a cone sideways in steady state, its rear tires sliding at the edge of their friction. That drift is an unstable equilibrium whose sliding tire cannot raise its lateral force. What handle is left, and which controllers can hold the car there? 
Open app Read Slides Solutions Download (782 kB) Cite 

11 
🚙 

Active Suspension Simulator for Comfort and Road Holding Through One Strut Force 
Active Vehicle Suspension · pages 263–287 · worked solutions at the end · lecture: 14 slides, 13.5 min 
One strut force pushes the body up and the wheel down, and near wheel hop the tire nearly fixes the body acceleration. How much comfort can a passive damper, a semi-active damper and a force actuator each buy before the wheel leaves the road or the strut reaches its stop? 
Open app Read Slides Solutions Download (693 kB) Cite 

12 
🏗️ 

Input Shaping on an Overhead Crane Where One Actuator Serves Two Outputs 
Overhead Crane Anti-Sway · pages 288–314 · worked solutions at the end · lecture: 14 slides, 13.5 min 
One drive on a gantry crane trolley has to park the trolley and leave the hanging load still, and no controller reads the swing. How much sway does a shaped command remove, what does it lose when its assumed cable length or the drive rating is wrong, and how does a predictive controller on the same model compare? 
Open app Read Slides Solutions Download (630 kB) Cite 

13 
🛠️ 

Stability Lobes and Adaptive Feed Control in a CNC Milling Simulator 
CNC Milling: Feed Control and Chatter · pages 315–337 · worked solutions at the end · lecture: 14 slides, 13.5 min 
An end mill clearing a pocket overloads its spindle in the corners and chatters above a critical depth, and both look like a cut that labors. Which limit does the feed override remove, which one only the spindle speed removes, and how does a controller tell them apart on line? 
Open app Read Slides Solutions Download (691 kB) Cite 

14 
🚘 

String Stability of Well-Tuned Followers in a Vehicle Platoon Simulator 
Vehicle Platoon and String Stability · pages 338–365 · worked solutions at the end · lecture: 14 slides, 13.5 min 
A car that follows another can settle smoothly after the car ahead changes speed and still pass the change back larger than it came. When does a line of well-damped followers let a brake tap die out, and what do the spacing policy, a radio link, human reaction delay and a predictive controller change? 
Open app Read Slides Solutions Download (758 kB) Cite 

15 
📖 

Summary and Outlook 
pages 366–380 · worked solutions at the end · lecture: 13 slides, 13.25 min 
Read Slides Solutions Download (274 kB) Cite 
Cite 

BibTeX RIS 
Copy Download .bib (volume and chapters) Download .ris (volume and chapters) 
Interactive Control Engineering: Principles and Applications , edited by John D. Hedengren. Produced by Advanced Process Solutions, LLC.
Every chapter has a simulator at apmonitor.com/apps . 
The books are licensed under CC BY 4.0 ;
the apps are released under the MIT License .
