# How a Plant Team Can Test Read-Only Case Reviews Without Touching a Single Valve

**Status:** Draft for site-side scoping — not an approved site protocol or a claim of field benefit.
**Purpose:** Give a plant controls or reliability team a plain, honest basis to decide whether to run a read-only workflow trial.

---

## Why Run a Read-Only Trial Before Making Any Claims?

Can a case-based, read-only tool help plant engineers pick a sound next check for recurring control problems while keeping human judgment and every unresolved case visible?

That is an open question to test, not a claim that the software improves plant results.
Current repository evidence comes from repeatable computer simulations, browser tests, and past public records.
Those tests prove how the software behaves; they do not prove field savings, time saved, or live-plant safety.

---

## How the Five-Step Read-Only Review Workflow Works

1. **Select one bounded CSV export:** A site reviewer chooses an eligible recurring case under the plant's own data rules. The reviewer opens the blinded Plant Case and original CSV on a site-controlled computer. The CSV stays in browser memory and is never uploaded.
2. **Pair two independent reviewers:** Each case goes to two different reviewers, each seeing it once. One reviewer records an independent first check *before* seeing any software suggestion. The second reviewer records a check *after* seeing the suggestion, clearly marked as advice-exposed.
3. **Keep every competing cause visible:** The case saves competing physical explanations, missing readings, both reviewer checks, the human decision, the action owner, and any later follow-up. Plant staff always decide whether to inspect, act, wait, or leave the case open.
4. **Compare follow-up windows honestly:** A later time window is compared only when it passes pre-agreed operating-mode and sensor checks. Any failed check marks the follow-up inconclusive, even if a chart looks nicer.
5. **Score the complete list offline:** Every screened case stays in the final count — including withdrawals, disagreements, missing follow-ups, and failed imports.

The `/study` page supports this paired capture path locally.
A coordinator creates a blinded case and sealed two-reviewer list, hands one envelope to each reviewer, and merges both submissions offline.
See the [paired study contract](architecture/PAIRED-SHADOW-STUDY.md) for commands and limits.

---

## Strict Safety and Data Boundary

- **Zero valve commands:** The software runs locally as read-only decision support. It cannot change targets, move valves, dispatch work orders, or run automatic actions.
- **People stay in charge:** Plant engineers and operators keep full authority over every diagnosis, field check, and equipment change.
- **Files stay on site hardware:** Source CSVs stay on the site computer unless a written data agreement authorizes another host.
- **Honest meaning of file hashes:** File fingerprints check whether bytes changed. They do not verify a person's identity, prove plant approval, or prove a field repair happened.

---

## What the Plant Team Agrees on Before Screening Begins

Before reviewing a single case, the site team sets clear written rules:
- Which recurring plant loops qualify and how many cases will be screened.
- How reviewers are assigned across shifts and units.
- What counts as a helpful first check, a misleading check, or an inconclusive follow-up.
- How disagreements, skipped cases, safety events, and data retention are handled.

First-check review time is only one narrow timing signal.
It is not total engineering time to solve a plant issue.

---

## What a Plant Needs to Start a First Conversation

No plant data is needed for an initial fit discussion.
The first conversation answers four plain questions:
1. Does a named controls or reliability owner want to test this workflow?
2. Are recurring loop or valve cases and clean CSV exports available?
3. Which existing shift or reliability review could host a side-by-side comparison?
4. Who at the site can review and approve a written study plan?

If any of those four pieces is missing, stop at a lab rehearsal or wait.
If the site wants to proceed, the next step is completing the [site preregistration template](../platform/frontend/tests/benchmarks/shadow-review-preregistration-template.md) and reviewing the [study protocol](../platform/frontend/tests/benchmarks/shadow-review-study-protocol.md).

---

## What Is Proven Today — And What Is Not

Today, the repository provides a working browser path from bounded CSV import through independent first check, advice reveal, human action record, follow-up comparison, and offline file verification.
Public replay audits still disclose four timezone-ambiguous source windows in cases `B015` and `B023`.
No operating-plant approval, partner contract, live-plant cohort, or field-benefit result is claimed anywhere in this repository.
