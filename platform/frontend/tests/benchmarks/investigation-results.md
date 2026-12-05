# Does Loop Doctor help choose a first check?

**Pilot decision.** Use the revised workflow in shadow reviews where an engineer can compare the command, positioner and independently measured travel. Keep sparse PV/SP/OP-only cases in the abstention stratum. Public evidence shows the software can preserve and revise a line of inquiry. The comparison found no improvement in first-choice relevance on fresh cases with a documented tentative cause. No independent reviewer timing is available.

## Frozen raw comparison

The [protocol](investigation-protocol.md) and revision rules were frozen at `e30cb7f`. Predictions were committed at `24e00b2` before opening the chemical-loop comments. Each arm received the same ten whole exports. Release `5b2e16b` and the revision ran as separate modules. The checklist's first question was whether operating mode was known. All ten exports supplied time, SP, PV and OP. All imported. None supplied mode, selected output or measured travel.

| Measure | Previous release | Revised workflow | Fixed checklist |
| --- | ---: | ---: | ---: |
| Asked about mode first | 8 | 8 | 10 |
| Asked who commanded the changing output first | 2 | 2 | 0 |
| Directly tested the annotated cause on fresh, cause-annotated records | 0/6 | 0/6 | 0/6 |
| Asserted a fault from the raw trace | 0/10 | 0/10 | 0/10 |
| Verified against an independently recorded first check | 0 available | 0 available | 0 available |

F025 repeats the full PV sequence of previously tested SACAC B008. Retain it for replay, exclude it from fresh claims. Of the other nine, five have a contributor's tentative stiction diagnosis, one a tentative disturbance and three no cause in the contributor text. F023's command-source question is more specific than a general mode query but does not directly test travel for stiction. No arm requested a channel already present as its first check. Whether obtaining those missing channels was unnecessary in practice is unknown. These are recordings from two contributor groups; different recording IDs do not establish independent sites. The duplicate check compared equal-length PV series with NumPy allclose against locally available earlier SACAC, buildings, chemicals, pulp/paper, metals, power and mining cohorts. Short clips or transformed duplicates can escape that check.

Source: [University of Alberta ISDB ZIP](https://sites.ualberta.ca/~bhuang/ISDB.zip), SHA-256 `3d79af7bc51d4597173771697d85412f658acac95df4c6139ca39eeb6a4a662b`, inspection_scope: selected_sections_read (chemicals 16–25 channels and contributor comments). [Frozen outputs](investigation-predictions.json) · [Per-case grades](investigation-scorecard.csv).

## What a subsequent observation changed

The [six-case source ledger](investigation-casebook.json) records what was initially visible, what later distinguished the explanations, and any reported action and outcome. The four development records come from two papers. Two other publication families were held apart from rule development. The Fisher abstract had already been seen. The disc-gauge account was selected after the rule freeze. The retrospective extraction was performed by the same evaluator who built the rules. These narrative records support conditional reasoning tests; they do not supply matched, identified pre-action historian exports for a head-to-head first-check replay.

The prior release could record an engineering action but produced no structured revised check. A human using the checklist could investigate travel; the checklist specifies no interpretation when observations disagree. The frozen revision kept the cause open on all six strict extractions. Two condenser plots explicitly compare controller output with positioner travel. Neither identifies a selected-output channel. On the two distillation loops, treating controller movement as measured travel would invent evidence. The Rayong plots show hunting, without establishing the specific stall-and-breakaway observation the form offered.

### Later production-rule audit (post-freeze)

Later sparse-trial changes altered the current first check on two of these ten revealed recordings: F023 and F025 now request a selected-output versus independent-travel comparison. F023's tentative contributor stiction label makes that a retrospective relevance match only. F025 duplicates SACAC B008 and remains excluded from fresh-case credit. Both cases still abstain from diagnosing a fault. `replay_investigation.py` deliberately pins the original revised freeze at `e30cb7f`; `audit_postfreeze_replays.py` runs the current rule separately. This later behavior does not change the frozen blinded result.

The most instructive miss was a plant-lab pressure valve. The positioner indicated response at a 0.5% signal change while a gauge on the disc showed no response below 8%. The frozen form could only mark the required evidence unavailable. The release now lets the engineer record conflicting measurement points and asks where the sensors attach before interpreting valve travel. Rayong can now record a different observed relationship and keep the case open. Both are **post-evaluation fixes**. Neither is a blind win. Confirming who owned the output also now leads to a selected-command versus independent-travel check. No automatic diagnosis or intervention follows a reviewer entry.

## Independent timing study

Assign each incident to two different engineers. Give one the trend alone and one the same trend plus the suggested check. Counterbalance arms across incident families and reviewers, and prevent a reviewer from seeing an incident twice. The facilitator can prepare the assisted view from a separately sealed case, showing only the original evidence and proposed check. Withhold other reviewers' answers and subsequent outcomes. Start the clock when the evidence becomes visible, stop when the reviewer commits a check or an abstention, and record timezone-aware start and submit timestamps, elapsed seconds, and active seconds separately. The browser study form provides a pause control for breaks or discussion. Have a third reviewer grade the answer against a predeclared evidence key with arm and timing hidden. Preserve unresolved cases and incorrect advice alongside the timings.

Generate the exposure header with `python platform/frontend/tests/score_shadow_reviews.py --template` and the screening/enrollment header with `--enrollment-template`. Record each judgment as `useful`, `unnecessary`, `unsupported`, `appropriate abstention` or `unresolved`, plus the adjudication source. Score both files together. The scorer reports all screened cases, every eligible case's enrollment status (including eligible `not_enrolled` cases), enrolled denominators, withdrawals, unpaired and no-exposure cases, dispute states and references, judgments by arm, follow-up and adverse-event review states, and paired active first-check review-time differences only for defensible checks. These differences are not total engineering time to disposition. Pre-agree eligibility, acceptance threshold, adverse-event handling, and sample size with the pilot owner before enrollment. There are currently zero partner-prospectively collected, fully adjudicated pairs; this protocol and scorer do not represent a conducted partner study.

To reproduce the raw comparison, run `python platform/frontend/tests/replay_investigation.py` from a full Git checkout with SciPy and Node 22+. To reproduce the narrative interpretations, run `node --experimental-strip-types platform/frontend/tests/replay_casebook.mjs`. The browser workflow verifies that the independent check precedes reveal and that the subsequent evidence survives reload, JSON export and shift handoff.
