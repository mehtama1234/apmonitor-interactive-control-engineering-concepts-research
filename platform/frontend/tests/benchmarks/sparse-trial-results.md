# Which sparse loops should get a valve-travel check first?

**Rule change (v3):** The production historian rules now distinguish a supported periodic stick-slip signature from a smooth but ambiguous cycle. The frozen retrospective comparison found three net additional direct relevance grades, no extra misdirected referral under the reviewed public labels, and no failure on four synthetic negative controls. These are public replay and synthetic-control gates only, not prospective usefulness, no-misdirection, or site-readiness evidence. The v3 rule combines quadrature phase-lag (`|corr(PV, OP)| < 0.75`), non-sinusoidal slip-jump kurtosis (`kurt(ΔPV) >= 2.2`), and stick-slip dwell (`>= 12%` of samples with flat `|ΔPV|` while `|ΔOP|` moves). In `historian.ts`, loops passing the stick-slip check surface the measured-travel check in `firstCheckDetail`, while smooth linear anti-phase cycles (`external-cycling`) receive an ambiguity question about upstream feed/pressure before actuator work.

*Original v1 note (superseded by v3):* The initial reversal-only heuristic had moved `chemicals-038` to the actuator queue and failed the `external-cycling` control before quadrature, slip-jump, and dwell gating were added.

## What changed in the blind trial

| Candidate's changed first check | Records | Interpretation |
| --- | --- | --- |
| Pulp/paper FC525 and QC100 | 2 | Contributors report stiction. Comparing selected output with independently measured travel directly investigates it. |
| Pulp/paper QC193 | 1 | Contributor reports a final-element dead zone and tight tuning. Physical travel is a relevant check; it cannot resolve both explanations alone. |
| Chemical pressure loop 2PC | 1 | Contributor favored a disturbance. The new valve-first referral was misdirected against that tentative label. |
| Pulp/paper TC153 | 1 | Contributor explicitly excludes stiction. The broader usefulness of the travel request is unknown. |
| Chemical TC2, PC5 and one untagged refinery flow record | 3 | No case-specific cause in the contributor text. Their correctness is unscorable. |
| Pulp/paper LC011 | 1 | Its complete PV series matches SACAC B011. Retained for replay and excluded from new-case credit. |

The comparison included 51 chemical and ten pulp/paper entries. Sixty could be aligned. Pulp/paper FC100 has 846 timestamps for 14,101 samples per signal, so both policies abstained from analysis at ingestion. Of the 59 aligned records without a detected duplicate, eight had an actuator annotation, seven a disturbance annotation, eight expressly ruled out stiction and 36 lacked an identified cause in the inspected text. On the 15 with a named positive cause, first-check relevance was 0/15 for production and 3/15 for the candidate. These are retrospective relevance judgments; no independent reviewer selected a first check on these records.

The initial v1 reversal-only candidate left the first check unchanged on the synthetic tracking step, flat PV and clock gap. On the external-cycle control, it asked for valve travel first even though a repeating period does not establish which signal drove the other. That false positive was the reason for adding the phase, slip-jump and dwell gates and a separate ambiguity path in v3.

## Evidence and reproduction

The [protocol](sparse-trial-protocol.md) and thresholds were committed at `ce5487e`. The conversion was corrected to retain incompatible channel lengths as errors. No rule or cutoff changed. The [65 predictions](sparse-trial-predictions.json) were frozen at `e37ba56` before reading contributor annotations (SHA-256 `7e5cad0ec3a2e6a3c958d45fec3659548152f163d11be5d1d92fa475bbc00d83`). The [label ledger](sparse-trial-labels.csv) records each asset, condition, certainty and overlap (SHA-256 `719f1981d207d74b3760ea4c37a085ecba7faa5d0ddcd6f7cb7f918b87417382`). The scorer verifies both hashes, rejects duplicate case IDs, and requires exact prediction/label denominator alignment. The audit compared equal-length full PV sequences with NumPy allclose against previous ISDB families, earlier files in this cohort and 43 readable SACAC PV columns. B013, B017 and B027 could not be compared with that decoder. Different clips, rescaling and reused physical assets may escape this check. Several records come from one refinery. File counts are not independent plant counts.

Source: [University of Alberta industrial benchmark archive](https://sites.ualberta.ca/~bhuang/ISDB.zip), SHA-256 `3d79af7bc51d4597173771697d85412f658acac95df4c6139ca39eeb6a4a662b`. Inspection scope: selected_sections_read (chemicals 26–76 and pulp/paper 1–10, native signals, brief and extended contributor comments). SACAC source URLs and individual hashes are in the [existing public scorecard](event-window-scorecard.csv).

From a full Git checkout in `platform/frontend`, run:

```sh
python tests/replay_sparse_trial.py
python tests/reveal_sparse_trial.py
python tests/score_sparse_trial.py
python tests/score_sparse_trial.py --csv
```

Replay requires Python with SciPy and Node with TypeScript stripping. It calls the real production engine at `d785d38`. The reveal command also accepts a local pinned ZIP and directory of cached SACAC exports. The CSV output joins every industrial label to both first checks and their grades.

## Pilot workflow

Open the offline pilot and reattach the original baseline CSV using **Reopen baseline trend**. The browser verifies the original SHA-256 and restores the saved tag mapping and inclusive sample bounds, including after reload. A changed file is rejected and clears the previous trend. Select **Process trend and controller output** to inspect timing on aligned sample axes with separate numeric ranges. Select **Selected output and measured travel** when both percent-of-span tags were mapped. Missing channels remain unavailable. Reviewers can inspect the evidence before sealing their independent check. The case record continues to store summaries and the source fingerprint; raw rows are held in browser memory while the trend is open.

Use this in shadow reviews to collect the actual first check, the observation that changed the decision and a comparable follow-up. There are no human timing or maintenance-outcome measurements in this experiment.
