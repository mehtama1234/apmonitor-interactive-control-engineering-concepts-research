# Loop Doctor shadow-review study

**Draft status:** `review_status: "draft_awaiting_meaning_review"`; `claims_allowed: false`.

**Study status:** This is a proposed component-study protocol, not an approval or evidence of site participation. The repository contains a synthetic paired capture and audit journey, but no partner-approved prospective cases or independently adjudicated site pairs. Obtain written site approval and freeze the site-specific preregistration before screening or exposure.

## Why the study counts misdirection

### Layer 1 · Everyday puzzle

**Puzzle:** Did the suggestion help the team look in the right place, or send it toward the wrong work?

**`everyday_words`:** `check`, `team`, `case`, `result`, `shift`.

**Plain answer:** Keep separate counts of helpful checks, checks that point the wrong way, and checks nobody can judge.

### Layer 2 · Familiar comparison

**Analogy:** A map is judged by whether it gets a search team to the right place, not by how detailed it looks.

**`what_analogy_does_not_preserve`:** Industrial cases involve hazards, process conditions, and site operating rules. A map analogy cannot decide which investigation is safe or useful.

**Transfer puzzle:** If the overall results pass but one review shift has more misdirected checks, does the study pass?

- **Strong:** Use the predeclared subgroup rule and keep the shift result visible even when the aggregate passes.
- **Partial:** Note the shift but do not say how it affects the gate.
- **Misconception:** Hide the shift difference inside the aggregate.

### Layer 3 · `precise_terms`

- `Misdirected judgment`: the blinded adjudicator's registered classification that a first check could send investigation in an incorrect, unnecessary, or harmful direction.
- `Reviewer-shift stratum`: exposures grouped by the actual shift when the reviewer performed the study task.
- `Full denominator`: all screened or enrolled cases and all exposures, including unresolved, withdrawn, missing, and unscorable records as applicable.

**Evidence boundary:** The current scorer can report adjudicated labels and denominators; it does not establish that an intervention or site outcome was harmful or prevented.

### Why ladder

1. Why count misdirection? A first check can steer real investigation.
2. Why separate it from usefulness? Useful and harmful directions are different outcomes.
3. Why group by reviewer shift and unit? An aggregate can hide where the check was misleading.
4. Why preserve missing and unresolved cases? Removing them can change the apparent share of each judgment.
5. Why limit conclusions to represented cases? The fundamental limit is `sample_support`: absent or sparse groups cannot support a general claim.

**`why_it_helps`:** Separate counts show which review groups meet the site's rule and which still need evidence.

**`disproof_test`:** This design fails if the output cannot show the misdirected numerator and all adjudicated exposures by arm, reviewer shift, and unit, or if unresolved cases disappear from the report.

### Evidence pins for this draft

| Source | SHA-256 | Inspection scope |
| --- | --- | --- |
| `platform/frontend/tests/score_shadow_reviews.py` | `407f9b3947e3e19fda91c6f2649b635e327460c71a47846e2ec588ad1658fe50` | `complete_source_read` |
| `platform/frontend/tests/benchmarks/shadow-review-preregistration-template.md` | `344675712325bbd07a89756337699d565dd89fa67a45d7795ded6ead550ba304` | `selected_sections_read` (shift and unit strata, outcomes, approval gates, and API flow review) |
| `vision/ROADMAP.md` | `76c863c579c16a123e94f57e0565a886ee641a5a8906ee142edc8464e12c448b` | `selected_sections_read` (Phase 2 remote data flow, Phase 4 and verification freshness) |

These pins describe the local design basis. They are not approvals, observations, or study results. Recheck hashes before human meaning review.

This component study compares the time and adjudicated quality of first checks on the same case under unaided and assisted review. The unaided reviewer records an independent check before seeing the recommendation. The assisted reviewer sees the saved recommendation before recording a check; that check is advice-exposed and is not independent of the tool. A faster first check counts as defensible only when a blinded adjudicator grades it `useful` or `appropriate abstention`. The scorer's active-time difference is a first-check review measure; it does not measure total engineering time to a defensible disposition. Pre-register that end-to-end outcome separately using site time logs.

Before screening begins, complete and obtain site approval for the [prospective preregistration template](shadow-review-preregistration-template.md). The template is currently unfilled and is not evidence of site approval or participation.

For a local completeness check and integrity record, save a completed copy of the template and run:

```sh
python platform/frontend/tests/freeze_shadow_protocol.py /path/to/site-preregistration.md \
  --output /path/to/protocol-freeze.json
```

The preflight rejects remaining template placeholders, missing required sections, and unchecked completion gates. A `ready_for_human_review` result means only that those local checks passed. The JSON records SHA-256 hashes for the exact protocol, current template, scorer, freeze-preflight and study-audit package tools, Plant Case verifier, complete frontend source tree, and locked build dependencies. Preserve it with the approved study materials; rerun after any change. The tool cannot verify approval references, data rights, or identity and does not authorize screening or exposure.

For prospective data, pass both the freeze record and the exact protocol to the scorer with `--protocol-freeze freeze.json --protocol site-preregistration.md`. The scorer verifies that protocol, full analysis dependency set, and current template hashes still match, then checks every screened and enrolled timestamp follows the freeze and every exposure starts at or after it. This is an integrity and ordering check only; it does not authenticate the site approval referenced by the protocol.

Cases marked ineligible or with unresolved eligibility remain in the screened counts and must not be enrolled or exposed. Record their status in the enrollment ledger.

## Blinding and assignment

Prepare a sealed case manifest with one row per case and a deterministic arm assignment. Counterbalance across reviewer order. Each reviewer sees a case once. Each reviewer opens the exact original baseline CSV alongside the blinded Plant Case; `/study` verifies its registered SHA-256 and sample bounds, then displays mapped tags, a trend, and paged source rows locally. The CSV remains in browser memory and is not sent over the network or included in the reviewer-session download; site data rules still govern whether reviewers may open that source. A case has two rows, one `unaided` and one `assisted`, with different reviewers. Record each reviewer's shift or crew on the exposure row; do not infer it from the case event shift. The unaided reviewer sees the saved trend without Loop Doctor's recommendation and submits an independent check. The assisted reviewer sees the saved trend and recommendation before recording a first check; this advice-exposed check is not independent of the tool. Neither reviewer sees the eventual action, follow-up, annotation, or the other arm's response. The `/study` route supports the blinded, reviewer-specific capture workflow for both arms and exports one session envelope per reviewer. The single-review `/pilot` route records only an unaided check and cannot be used as an assisted exposure. Browser capability does not replace a site-approved assignment procedure or authenticate reviewer identity, screen visibility, or approval.

## Timing

For the unaided arm, start timing when the baseline export and event window become visible. For the assisted arm, show the saved recommendation before timing begins; start when the baseline and recommendation are visible together. Stop either arm when the reviewer submits a first check or an explicit abstention. Record ISO timestamps, elapsed seconds, and active seconds separately. Elapsed seconds must match the timestamp gap within two seconds; active seconds must be positive and no greater than elapsed seconds. Exclude breaks and discussion from active seconds; do not count case loading as review time.

## Adjudication

Use a third reviewer who is blind to arm and timing. Grade against the case evidence key as `useful`, `unnecessary`, `unsupported`, `misdirected`, `appropriate abstention`, or `unresolved`. The site-specific frozen rubric must distinguish `misdirected` from `unnecessary` and `unsupported`; do not classify a case from its result alone. Record the evidence reference with the full source SHA-256 and the adjudicator for every row. For `/pilot`, the scorer recomputes Plant Case v2 `exposure_basis_sha256` from the frozen advice, baseline scope, and captured unaided check; legacy v1 rows remain separately reported but did not bind the actual controller-output mapping. For paired `/study`, verify `paired_session_v1` against the session envelope and blinded case; it binds the arm-specific first check, advice visibility, timing, assignment, and case basis. The assisted check is advice-exposed. Neither basis establishes identity, approval, or that advice was actually viewed. Maintain a separate enrollment ledger for every screened case, including screening, enrollment, and withdrawal timestamps; unit; event shift; eligibility; enrollment status; withdrawal reason and data-use disposition; dispute status/reference; follow-up status; adverse-event status; and adverse-event review status. An enrolled case needs an `enrolled_at` timestamp no earlier than `screened_at`; every exposure must start at or after enrollment. A not-enrolled case must not have an enrollment timestamp. A withdrawn case needs a `withdrawn_at` timestamp no earlier than enrollment, and its exposure submissions must be no later than that time. It must be marked `exclude` or `include_per_protocol`; every non-withdrawn case must be `not_applicable`. The protocol must state whether previously collected exposure data may be retained and analyzed after withdrawal. Excluded withdrawal data must not appear in the exposure file, though the case stays in the enrolled denominator and the minimum approved withdrawal record remains. `include_per_protocol` is a data-preparer declaration, not proof of authorization; use it only when the written site-approved protocol permits analysis after withdrawal. The scorer cannot verify site approval. Record `none` separately from `unknown`; retain reviewer disagreement, adjudicator disagreement and other disputes with a reference where available. Missing follow-ups, withdrawals, unpaired cases and enrolled cases with no exposure rows remain in the enrolled denominator.

## Analysis

Report screened and eligible counts, the enrollment status of every eligible screened case (including eligible `not_enrolled` cases), enrolled denominator, withdrawn, paired, unpaired, no-exposure, and fully adjudicated counts. Report case denominators by unit and event shift; report exposure counts, judgments, and misdirected counts by arm and reviewer shift, including the unit/reviewer-shift strata. Keep `unknown`, unresolved, missing, and unavailable groups visible. Report follow-up comparability, disputes, and adverse-event review states by the registered case strata. Compute paired active first-check time differences (unaided minus assisted) only for cases where both answers are useful or appropriate abstentions. Publish every pair-level difference and label it as first-check review time; a positive difference means the assisted review was faster for that pair. These paired differences alone do not establish a causal time benefit. Do not describe them as engineering time saved or total time to disposition, and do not report a time benefit when there are no complete adjudicated pairs with defensible checks in both arms.

Generate the exposure file with `python tests/score_shadow_reviews.py --template` and the enrollment ledger with `python tests/score_shadow_reviews.py --enrollment-template`. A report from `python tests/score_shadow_reviews.py exposures.csv --enrollment enrollment.csv` is a preliminary exposure and enrollment summary. Authoritative prospective scoring must use `--case-bundles exported-cases/` for Plant Case chronology, source mapping, and source-byte checks; paired `/study` scoring must also use `--study-cases STUDY_DIR/ --blinded-cases BLINDED_DIR/` to bind both arm rows to their session envelopes and reviewer-facing cases. For a single-review `/pilot` Plant Case, every row must be `unaided` and its reviewer, shift, start, submit, elapsed, and active values must match that case's recorded pre-recommendation check. An `assisted` row cannot be validated against that v1 single-review check; the separate paired envelope is required for an authoritative pair. Retain cases whose action predates the relevant reviewer session in the screened and enrolled denominators and submitted exposure counts, but list their judgments and exclude their rows from prospective paired comparisons. Review every excluded case and reason against the registered protocol before interpreting results. The scorer rejects exposures without an eligible enrolled case, exposures that begin before enrollment or are submitted after withdrawal, exposure rows for withdrawn cases whose registered disposition excludes their data, duplicate case/reviewer rows, and completed enrollments missing either arm, while reporting incomplete cases without removing them from the denominator.
