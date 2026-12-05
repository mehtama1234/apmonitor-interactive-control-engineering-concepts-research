# Paired shadow-review study envelope

**Status:** The versioned session envelope, per-reviewer assignment capsules, offline CLI, reviewer capture route, exposure-ledger bridge, and portable paired-session audit are implemented. The browser journey is local-only and produces one session envelope per reviewer. This does not approve a study, authorize data collection, or establish field evidence.

## Why this is a separate contract

`control-os.plant-case.v1` records one pre-recommendation independent check. Its verifier and the study scorer now bind the exported `unaided` row to that recorded reviewer and timing. The v1 Plant Case schema remains frozen: do not add a second check to that schema or infer a second arm from a duplicated CSV row. Ordinary Plant Case import also refuses shadow-study records, so the study workflow must remain isolated from ordinary case history.

Use a separate `control-os.shadow-review-study-case.v2` envelope. It retains the digest and creation time of the blinded case and the common commitment to the coordinator's two-assignment roster. It includes only the assigned reviewer's capsule until coordinator-side merge. Each assignment leaf contains a cryptographically random 128-bit nonce; the capsule also carries the sibling leaf digest. A reviewer can verify the roster commitment without receiving the other reviewer's identifier, assignment reference, or salt, which prevents easy guessing from predictable labels. The sibling digest is hiding metadata, not proof that a real-world coordinator approved the roster. This leaves Plant Case v1 unchanged.

## Required case envelope

- `caseId`: exact opaque case ID shared with the enrollment ledger and outcome bundle.
- `blindedBundleSha256`: digest of the verified outcome-free Plant Case reviewer copy; `blindedBundleCreatedAt` preserves its time bound.
- `assignmentCapsules`: one reviewer-specific assignment commitment on a reviewer envelope; the merged coordinator copy contains both. Each capsule binds the case, blinded bundle, roster ID, assigned row, sibling leaf digest, and common roster root. The full roster stays with the coordinator.
- `assignmentRosterSha256`: SHA-256 commitment to the two assignment leaves and case/bundle identity. It is not a signature or approval.
- `sessions`: append/merge-only records, one per assigned reviewer. Each includes a unique session ID, arm, assignment reference, reviewer code, reviewer shift, first check, started/submitted timestamps, elapsed and active seconds, a declared advice-visibility state, and a SHA-256 basis binding those values to the blinding bundle and roster digest. The unaided first check is independent of the recommendation; the assisted first check is recorded after advice is visible and is not independent of it.
- `status`: `awaiting_review`, `incomplete`, or `ready_for_adjudication`; it must remain incomplete with a missing arm, duplicate reviewer, incomplete session, or invalid chronology.
- `envelopeSha256`: canonical digest covering all fields except itself.

The intended unaided session sees the baseline without advice until submission. The intended assisted session sees the baseline and recommendation before its timer starts. The `/study` route reads the arm from its one-assignment capsule, so there is no free-text assignment selector. Give each reviewer their own envelope and never expose the coordinator roster or a prior submitted review to the other reviewer. The browser still cannot authenticate the reviewer or prove which pixels they saw. Hashes do not prove study conduct, approval, or independence; controlled assignment delivery and protocol procedure remain necessary.

## Merge and verification rules

1. Verify the source Plant Case Bundle and all mapped source bytes before creating a blinding case envelope. Strip decision, action, follow-up, workspace history, and prior shadow-review fields from the reviewer-facing copy.
2. The coordinator seals a two-reviewer roster, then issues a distinct empty envelope to each reviewer. Verify each capsule proof before a session starts. The reviewer copy contains no other reviewer code/reference. The offline UI cannot prove who completed the session or authenticate roster approval.
3. Append each session once. Reject duplicate session IDs, duplicate reviewers, repeated arm submissions, assignments that do not match the roster, mismatched case digests, incorrect declared advice visibility, invalid timestamps, or active time outside elapsed time. The append/merge APIs do not offer revision operations. Since there are no signatures, an editor can still replace a session and recompute its hashes.
4. After the two sessions merge, render exposure rows with judgment and adjudicator fields blank. The independent adjudicator then fills those fields using a registered label and evidence reference under the frozen protocol. Do not score the rows before adjudication is complete. Preserve missing, unresolved, withdrawn, and unpaired cases in the complete denominator.
5. At packaging, verify each adjudicated exposure row against the exact session record, then verify case/source linkage and chronology against the outcome Plant Case. If an action predates either session, exclude the case from prospective paired comparisons and preserve it in all screened/enrolled/submitted denominators.
6. The audit report must distinguish envelope integrity, assignment-reference presence, reviewer/session consistency, Plant Case integrity, source-byte status, adjudication completeness, and site-approval authentication. Hashes establish byte consistency only; they do not authenticate identity, assignment, consent, or approval. A person who can edit a JSON envelope can recompute its hashes, so signed roster/session attestation or an independent controlled capture process remains necessary for authenticated evidence.

## Offline CLI

From `platform/frontend`, after exporting the full outcome case, prepare the blinded review copy:

```sh
node --experimental-strip-types tools/shadow-study-case.mjs blind outcome-case.json > blinded-case.json
```

Create `roster-input.json` from the site-approved assignment record, using the exact `caseId` and `bundleSha256` value from `blinded-case.json` as `caseId` and `blindedBundleSha256`, then seal and bind it:

```sh
node --experimental-strip-types tools/shadow-study-case.mjs roster roster-input.json > roster.json
node --experimental-strip-types tools/shadow-study-case.mjs issue blinded-case.json roster.json reviewer-envelopes
```

`issue` creates a new directory containing `reviewer-01.json` and `reviewer-02.json` as separate files, and refuses to overwrite an existing directory. Deliver exactly one reviewer file to each assigned reviewer. Alternatively, use `create blinded-case.json roster.json <assignment-ref>` once for each assignment. Keep the coordinator roster private; do not combine or send both files together to either reviewer.

Each isolated reviewer submits one JSON session containing `sessionId`, `assignmentRef`, `arm`, `reviewerCode`, `reviewerShift`, `firstCheck`, `startedAt`, `submittedAt`, `elapsedSeconds`, `activeSeconds`, and `adviceVisibleBeforeStart`. Append each session to a separate copy of the initial envelope, then merge the copies:

```sh
node --experimental-strip-types tools/shadow-study-case.mjs append unaided-empty.json blinded-case.json unaided-session.json > unaided-envelope.json
node --experimental-strip-types tools/shadow-study-case.mjs append assisted-empty.json blinded-case.json assisted-session.json > assisted-envelope.json
node --experimental-strip-types tools/shadow-study-case.mjs merge unaided-envelope.json assisted-envelope.json > paired-study-case.json
node --experimental-strip-types tools/shadow-study-case.mjs verify paired-study-case.json blinded-case.json
```

The merged envelope becomes `ready_for_adjudication` after one valid session per arm and both capsules. This is a data-integrity state, not proof that reviewers saw the intended screen or were independent. The `/study` browser route takes the blinded Plant Case Bundle, its exact original baseline CSV, and the reviewer-specific empty envelope. Before assignment reveal, it checks the source SHA-256 against the registered baseline, selects the recorded sample bounds, reconstructs the declared loop and sample count, and displays the signal map, trend, and paged raw rows. The CSV stays in browser memory and is not included in the reviewer session download. Timing starts only after an explicit click; advice is visible before that click only for the assisted arm. A prior review is rejected. The route does not make network calls or persist case data. The capsule hides the other reviewer's code/reference from this file, but does not authenticate assignment delivery, identity, consent, screen visibility, or approval.

`node --experimental-strip-types tools/shadow-study-case.mjs exposures <paired-envelope.json> <blinded-bundle.json>` renders the merged sessions into the existing exposure CSV schema. It preserves each first check and registered source fingerprint in the evidence-reference field, uses the paired session basis fingerprint, and deliberately leaves judgment and adjudicator blank for the blinded human adjudication step. Do not score these rows until an independent adjudicator fills those fields under the frozen protocol.

The portable `study-audit-package.py pack ... --study-cases DIR --blinded-cases DIR` option includes those envelopes and the exact reviewer-facing Plant Case bundles. It validates their roster/envelope/session-basis hashes, verifies assignment-to-arm/reviewer mapping, links each blinded bundle to the outcome Plant Case by case ID, baseline and recommendation, and binds every submitted session to exactly one exposure row by case, reviewer, arm, shift, times, durations, first check and evidence references. `verify` repeats that audit and checks it matches the manifest. The link is an integrity cross-check; judgment, reviewer identity and conduct remain subject to protocol and human audit. Omitting both options preserves the legacy ledger audit and reports `not_supplied`.

## Acceptance path

- Existing v1 Plant Case bundles and ordinary history import remain byte-for-byte readable and unchanged.
- Unaided and assisted reviewer views are distinct, and the browser journey proves the exact source fingerprint and sample bounds are checked and the trend/raw rows are shown before review; the recommendation is hidden before the unaided first check and visible before the assisted timer starts.
- Two reviewer-specific capsules hide the opposite assignment's reviewer code/reference from each starting envelope, then merge into one checksummed envelope with separate reviewers; replaying a session or editing its arm, timing, reviewer, advice state, or source digest without recomputing digests fails verification. Hash recomputation is detectable only with a separate signature or controlled capture system.
- The production browser journey carries the actual isolated reviewer downloads through merge, exposure-row rendering, independent fixture adjudication, scorer, source-byte verification and portable audit-package verification; it asserts one paired synthetic case and does not claim site approval.
- Browser and CLI fixtures remain synthetic. Prospective claims require written partner approval, a frozen site protocol, complete denominators, and the preregistered usefulness and no-misdirection gates.
