# Loop Doctor shadow-review study

The study asks whether the assisted review produces a defensible first check faster than the same historian case reviewed unaided. It does not treat a faster answer as useful unless a blinded adjudicator grades it as `useful` or `appropriate abstention`.

## Blinding and assignment

Prepare a sealed case manifest with one row per case and a deterministic arm assignment. Counterbalance across reviewer order. Each reviewer sees a case once. A case has two rows, one `unaided` and one `assisted`, with different reviewers. The assisted reviewer sees the saved trend and Loop Doctor recommendation only after recording their first check. Neither reviewer sees the eventual action, follow-up, annotation, or the other arm's response.

## Timing

Start timing when the baseline export and event window become visible. Stop when the reviewer submits a first check or an explicit abstention. Record ISO timestamps and active seconds. Do not count breaks, case loading or discussion. The scorer rejects a timestamp/seconds mismatch greater than two seconds.

## Adjudication

Use a third reviewer who is blind to arm and timing. Grade against the case evidence key as `useful`, `unnecessary`, `unsupported`, `appropriate abstention`, or `unresolved`. Record the evidence reference and adjudicator for every row. Retain missing follow-ups, withdrawals and unpaired cases in the enrollment log. They are not silently removed from the denominator.

## Analysis

Report enrolled, paired, and fully adjudicated counts. Report all judgment counts per arm. Compute paired seconds saved only for pairs where both answers are useful or appropriate abstentions. Publish the median and every pair-level difference. Do not report a time benefit when there are no independent timed pairs.

Generate a blank collection file with `python tests/score_shadow_reviews.py --template`. Validate it with `python tests/score_shadow_reviews.py study.csv`.
