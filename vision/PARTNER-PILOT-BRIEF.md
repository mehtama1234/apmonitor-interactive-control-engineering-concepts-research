# Read-only Plant Case pilot brief

**Status:** Draft for site-side scoping; not an approved protocol or a claim of field benefit.
**Purpose:** Give a controls or reliability team a concrete basis to decide whether to scope a prospective workflow study.

## The question

Can a case-based, read-only workflow help engineers identify a useful next observation for recurring control problems while preserving uncertainty, human judgment, and the complete case denominator?

This is an evaluation question, not a claim that the platform improves plant performance. Existing repository evidence comes from deterministic simulations, browser fixtures, and retrospective public records. It does not establish prospective usefulness, time saved, safety, or field efficacy.

## Proposed workflow

1. A site reviewer selects an eligible case and a bounded historian export under the site's existing data-handling rules. Each reviewer opens the blinded Plant Case and the exact original baseline CSV on a site-controlled device; `/study` verifies the registered source fingerprint and sample bounds before showing the trend and mapped source rows. The source CSV remains in browser memory and is not part of the session download.
2. A sealed assignment gives each case to two different reviewers, each seeing it once. In the unaided arm, the reviewer records an independent first check before any recommendation is shown. In the assisted arm, the reviewer sees the saved recommendation before recording a first check; this check is advice-exposed, not independent of the tool. Counterbalance reviewer order under the site-approved assignment plan.
3. The team retains the competing explanations, missing evidence, unaided independent check, assisted advice-exposed check, recommendation, decision, action owner, actual disposition, and any declared follow-up. The site team decides whether to investigate, act, defer, or leave the case unresolved.
4. A later window is compared only under preregistered source, operating-regime, and measurement criteria. A failed comparability gate remains inconclusive even if a metric moves favorably.
5. The complete screened and enrolled ledger is scored offline. Withdrawals, abstentions, disputes, import failures, missing exposures, and missing follow-ups remain visible in their applicable denominators.

The repository now supports this paired capture path through `/study`: the coordinator creates a blinded case and sealed two-reviewer roster, issues one reviewer-specific envelope to each reviewer, then merges their separate submissions. The offline bridge renders exposure rows for independent adjudication, and the portable audit package can bind the paired envelopes and blinded reviewer copies to the outcome case and source evidence. The sealed `/pilot` route remains a single-review workflow and cannot produce a paired comparison. See the [paired study contract](architecture/PAIRED-SHADOW-STUDY.md) for commands and integrity limits. This is implementation readiness only; it does not authorize enrollment or collection of site data.

## Operating boundary

- The pilot uses site-authorized exports and runs as local read-only decision support. It has no plant write path, setpoint change, work-order dispatch, or autonomous action.
- Plant personnel retain authority over diagnosis, investigation, intervention, and closure.
- Source files stay on the site-controlled device unless a separate written data-handling agreement explicitly authorizes another route. The Plant Case can carry fingerprints and bounded summaries; source bytes are included in an audit package only when a reviewer explicitly maps them.
- Browser and audit hashes support integrity checks. They do not authenticate a person, prove historian origin, establish site approval, or prove an action occurred.

## Measures to agree before screening

The site and study reviewers must set and approve the eligibility rules, sample size, assignment method, primary usefulness measure, misdirection definition and margin, uncertainty rule, adverse-event handling, data retention and withdrawal rules, and minimum case coverage by unit and event shift plus reviewer coverage by shift. The protocol must state how disagreements, abstentions, ineligible cases, withdrawals, and inconclusive follow-ups are handled before any cases are screened.

The platform can report case and exposure denominators, independent first-check judgments, misdirected and unscorable checks, follow-up comparability, disputes, adverse-event review states, and paired active first-check review time. First-check time is not total engineering time to a defensible disposition. Any claim about engineering time, outcome, or operational value requires a separately defined site measure and approved comparison.

## What the site would need to provide

- A site owner from controls, reliability, or operations, plus a data-governance contact and an independent adjudicator.
- A recurring review process and a candidate case population with bounded pre-action exports and enough context to identify actual first checks and dispositions.
- Site-approved eligibility, data handling, reviewer roles, escalation, retention, withdrawal, and study procedures.
- A decision on whether the organization wants a workflow rehearsal only or is prepared to consider a prospective production-site study. A lab or testbed rehearsal is useful for workflow fit but cannot stand in for production-site evidence.

## First scoping conversation

No data is needed for an initial fit discussion. The conversation should decide whether a named site-side owner exists, whether recurring cases and suitable exports are available, which existing review process could host a shadow comparison, and who can approve a study protocol. If those conditions are absent, stop at workflow rehearsal or defer the study.

If a site wants to proceed, the next artifact is the [site preregistration template](../platform/frontend/tests/benchmarks/shadow-review-preregistration-template.md). It must be completed, reviewed, and approved by the site before screening. The [study protocol](../platform/frontend/tests/benchmarks/shadow-review-study-protocol.md) explains the ledger, exposure, freeze, scoring, and portable audit requirements. A local freeze records hashes and chronology only; it does not authenticate the site's approval.

## Evidence available now

The repository has a reproducible browser path from bounded CSV import through independent first check, advice reveal, human action record, comparable or inconclusive follow-up, portable Plant Case export, and offline source/history audit. Cross-loop, drift, safety, and economic analyses can be linked to the same case. Deterministic public replays and synthetic controls are repeatable, but remain retrospective or simulated. Current public replay audits disclose four timezone-ambiguous source-window changes in B015 and B023; these remain visible limitations, not prospective evidence.

No operating site approval, partner agreement, prospective case cohort, independent first-check adjudication, or field-benefit result is recorded in the repository.
