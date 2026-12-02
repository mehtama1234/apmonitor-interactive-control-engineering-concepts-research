# Why can an insulin pump that chases high blood sugar aggressively crash a patient into dangerous low sugar?

> **Status:** `draft_awaiting_meaning_review` · `claims_allowed: false` · **Everyday words:** one-way, stack, low, person, wait

## Layer 1 — Everyday Puzzle & Plain Answer
**Puzzle:** Why can an insulin pump tuned like a standard thermostat crash blood sugar dangerously low after a meal?

An insulin pump is one-way: it can only push blood sugar down, and each dose keeps working while you wait. Chasing a meal spike too hard makes doses stack up and crash blood sugar dangerously low, where harm is much worse. Because each person reacts differently, safe loops start gently, count pending doses, and guard the low floor.

## 5-Rung Why-Ladder (Fundamental Limit: `sample_support`)
1. **What changed:** Medical closed-loop controllers combine asymmetric risk penalties (heavy penalty on hypoglycemia), pending-dose (insulin-on-board) accounting, and online feedback adaptation from population priors.
2. **Why it helps:** Counting already-infused drug still absorbing prevents dose stacking, while asymmetric low-side weighting and patient feedback avoid fatal lows despite 2x-3x person-to-person sensitivity spread.
3. **Why that matters:** Protects living patients against the sample_support gap at startup (unknown individual physiology) under one-sided actuation and delayed absorption.
4. **Simple picture:** Salting a pot of soup that takes five minutes to dissolve: you can never un-salt it once it is too salty, so you taste slowly and account for salt already stirred in.
5. **What would disprove it:** If a symmetric PID without insulin-on-board accounting avoids post-meal hypoglycemia across a 2x more insulin-sensitive patient as cleanly as an asymmetric IOB-aware controller, this explanation fails.

## Layer 2 — Familiar Example, Break Point & Transfer Check
- **Familiar situation:** Taking pain medicine or caffeine that takes 45 minutes to kick in: taking a second full dose after 15 minutes because you do not feel it yet causes an overdose once both hit together.
- **Where the analogy breaks:** Unlike a one-time pill, an artificial pancreas doses continuously against unannounced meals and exercise, and severe hypoglycemia can cause coma within minutes.
- **Boundary / counterexample:** Even with IOB accounting and asymmetric risk, unannounced intense exercise or sensor dropout can still require rescue carbohydrates or manual safety fallback.
- **Transfer puzzle:** An automated fish-pond chemical doser adds acid to lower water pH (it has no base pump to raise pH back up), and mixing takes 20 minutes. Dropping below pH 6.0 kills the fish, while pH 7.8 is harmless for hours. *Predict why a symmetric PID controller kills the fish after a rainstorm shifts pH up, and name the two guards needed.*
  - *Strong answer:* Explains that one-sided acid dosing plus 20-minute mixing lag causes symmetric PID to stack acid and crash pH below 6.0; specifies asymmetric low-pH risk weighting / floor suspend and tracking pending unmixed acid in transit.
  - *Common misconception:* Assumes tightening proportional gain will hold pH right at 7.0 without undershoot.

## Layer 3 — Technical Names & Provenance
- **Technical names:** **Insulin-on-Board (IOB)** (tracking how much already-infused dose is still absorbing so fresh doses do not stack), **One-Sided Actuation** (a pump that can only push glucose down and stops at zero with no reverse gear), **Asymmetric Clinical Risk Cost** (penalizing dangerous low sugar far more heavily than equally sized high sugar), **Population PK/PD Model Mismatch** (the 2x-3x gap between an average textbook patient and the real person connected to the pump)
- **Source:** `research/deep-surveys/biological-human-sparse-safety-control.md` (SHA-256: `09d794f3e1d0aaf0…`)
- **What proof does not establish:** Simplified glucose-insulin models are educational control demonstrations and do not constitute clinical dosing advice or FDA-cleared medical algorithms.
