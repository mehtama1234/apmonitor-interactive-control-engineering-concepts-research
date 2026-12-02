# Loop Doctor · read-only reliability review

Open **Loop Doctor → Loop review**. Import an export or load the labeled example. Map the columns, enter engineering units, and open the case. Inspect the evidence and rival explanations. Record the owner, operator correction or maintenance finding, action actually taken, timestamp and target reduction. Return with a later export to evaluate the outcome. The case selector reopens saved cases on this browser origin. Download the JSON record for handoff.

The bundled example is synthetic. Its baseline starts at 08:00 UTC on 1 January 2026 and the follow-up starts the next day. For a walkthrough, record a simulated positioner inspection at 12:00 UTC on 1 January and a 20% reduction target. Use actual action details for plant cases.

## Export contract

Use a comma-separated UTF-8 file, one loop ID, strictly increasing ISO timestamps with timezone, PV and setpoint in the same engineering units, request in percent of span and controller mode. Map selected output and measured travel separately. Upstream pressure, production rate, grade and quality are independent optional columns. Only good AUTO intervals enter the error metric. A missing quality column permits preliminary diagnosis and prevents a conclusive follow-up. Empty numeric fields are missing observations. Non-numeric values, duplicate timestamps and mixed-loop files require correction before import. CSVs support quoted fields, escaped quotes, BOM and CRLF.

A review uses the time-weighted mean absolute setpoint error on adjacent usable samples, excluding gaps over 2.5 median intervals. Both windows need at least 12 usable AUTO samples, 80% usable time coverage, compatible cadence and duration (0.8–1.25×), the same single grade, production rate within 10% and setpoint within 2% of the baseline median. Compare the same engineering units and production-rate scale. These thresholds are pilot hypotheses. A near-zero baseline, missing regime evidence or overlapping windows produces an inconclusive result.

Positioner lag, scan timing and common disturbances can mimic friction. Same-time correlation cannot establish upstream causation. Site inspection can contradict the suggested next action. The recorded outcome measures the agreed tracking-error target; causal attribution and benefits such as reduced maintenance time need separate evidence.

The case record contains summaries, source SHA-256, mappings, observed evidence, the actual decision and follow-ups. Raw samples remain in browser memory during import. Browser storage is device- and origin-specific; clearing it removes saved cases. Download the record for a durable handoff. Plant actuation, tuning deployment and work-order dispatch are outside this workflow. [Pilot roadmap](../ROADMAP.md)
