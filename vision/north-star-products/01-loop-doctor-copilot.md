# Loop Doctor: Read-Only Reliability Review

Open **Loop Doctor** and select **Loop review**.
Import a plant data file or load the labeled sample file.
Map the columns, enter the physical units, and open the case.

Inspect the measured evidence and the rival explanations.
Record the case owner, the operator note or maintenance finding, the action taken, the time, and the target error drop.
Return with a later export to score the outcome.
The case selector reopens saved cases on this browser origin.
Download the case record file to share it with another team.

The bundled sample file uses simulated plant data.
Its baseline starts at 08:00 UTC on 1 January 2026, and the follow-up starts one day later.
For a walkthrough, record a simulated valve-positioner check at 12:00 UTC on 1 January with a 20% error-drop target.
Use real field action details for live plant cases.

## Export File Rules

Provide a UTF-8 comma-separated file for a single control loop.
Timestamps must increase strictly and include a timezone.
Measured value and target value must share the same physical units.
Controller output request must be in percent of full valve span, alongside the controller mode.

Map the selected output command and the measured valve travel as separate columns.
Upstream supply pressure, production rate, product grade, and signal quality are optional columns.
Only good automatic-mode intervals enter the error calculation.
If the quality column is missing, you get a preliminary diagnosis only, not a conclusive follow-up.

Blank numeric cells count as missing readings.
Non-numeric text, duplicate timestamps, or mixed loop IDs must be fixed before import.
The importer handles quoted fields, escaped quotes, UTF-8 byte-order marks, and Windows line endings.

## Follow-Up Scoring Rules

The review scores time-weighted average absolute target error across adjacent usable samples.
Time gaps larger than 2.5 times the median sample interval are excluded.
Both baseline and follow-up windows need at least 12 usable automatic-mode samples and 80% usable time coverage.

Both windows must match in sample spacing and total length within 0.8 to 1.25 times.
Both windows must share one product grade, keep production rate within 10%, and hold target value within 2% of baseline median.
Compare identical physical units and production-rate scales.
These thresholds are pilot hypotheses.
A near-zero baseline error, missing operating-state evidence, or overlapping windows yields an inconclusive score.

## Limits of Observational Evidence

Valve-positioner lag, scan timing, and shared upstream upsets can look like valve sticking.
Matching timing alone does not prove an upstream cause.
A physical field inspection can contradict the suggested next check.
The recorded follow-up measures only whether target tracking error met the agreed drop.
Proving cause and effect or maintenance time savings needs separate field evidence.

## Storage and Safety Boundary

Each case record stores summaries, file SHA-256 hashes, column mappings, observed evidence, the logged decision, and follow-ups.
Raw data rows stay in browser memory during import.
Browser storage belongs to one device and one origin, so clearing browser data removes saved cases.
Download the record file for durable handoff.
Writing to plant equipment, pushing tuning changes, and dispatching work orders stay outside this tool.
See [Pilot roadmap](../ROADMAP.md).
