# Why can an insulin pump that chases high blood sugar aggressively crash a patient into dangerous low sugar? — Clean Companion Writeup

> **Domain:** `apmonitor-interactive-control-engineering-concepts-research` · **Fundamental Limit:** `sample_support` · **Status:** `draft_awaiting_meaning_review`

## 1. Plain-Language Takeaway
**Puzzle:** Why can an insulin pump tuned like a standard thermostat crash blood sugar dangerously low after a meal?

An insulin pump is one-way: it can only push blood sugar down, and each dose keeps working while you wait. Chasing a meal spike too hard makes doses stack up and crash blood sugar dangerously low, where harm is much worse. Because each person reacts differently, safe loops start gently, count pending doses, and guard the low floor.

## 2. 5-Rung Why-Ladder
1. **What changed:** Medical closed-loop controllers combine asymmetric risk penalties (heavy penalty on hypoglycemia), pending-dose (insulin-on-board) accounting, and online feedback adaptation from population priors.
2. **Why it helps:** Counting already-infused drug still absorbing prevents dose stacking, while asymmetric low-side weighting and patient feedback avoid fatal lows despite 2x-3x person-to-person sensitivity spread.
3. **Why that matters:** Protects living patients against the sample_support gap at startup (unknown individual physiology) under one-sided actuation and delayed absorption.
4. **Simple picture:** Salting a pot of soup that takes five minutes to dissolve: you can never un-salt it once it is too salty, so you taste slowly and account for salt already stirred in.
5. **What would disprove it:** If a symmetric PID without insulin-on-board accounting avoids post-meal hypoglycemia across a 2x more insulin-sensitive patient as cleanly as an asymmetric IOB-aware controller, this explanation fails.

## 3. Analogy & Where It Breaks
- **Familiar example:** Taking pain medicine or caffeine that takes 45 minutes to kick in: taking a second full dose after 15 minutes because you do not feel it yet causes an overdose once both hit together.
- **Where it breaks:** Unlike a one-time pill, an artificial pancreas doses continuously against unannounced meals and exercise, and severe hypoglycemia can cause coma within minutes.

## 4. Active-Recall Transfer Check
- **Scenario:** An automated fish-pond chemical doser adds acid to lower water pH (it has no base pump to raise pH back up), and mixing takes 20 minutes. Dropping below pH 6.0 kills the fish, while pH 7.8 is harmless for hours.
- **Question:** *Predict why a symmetric PID controller kills the fish after a rainstorm shifts pH up, and name the two guards needed.*
- **Strong answer:** Explains that one-sided acid dosing plus 20-minute mixing lag causes symmetric PID to stack acid and crash pH below 6.0; specifies asymmetric low-pH risk weighting / floor suspend and tracking pending unmixed acid in transit.
- **Common misconception:** Assumes tightening proportional gain will hold pH right at 7.0 without undershoot.
