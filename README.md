# Why Automatic Machines Swing, Drift, or Trip — And How Physical Limits Explain Every Fix

Why does turning a controller dial harder make a slow tank swing worse? Why do quiet plant logs show the exact backwards valve direction? Why does selling peak grid power trigger a blackout during an outage?

This repository explains real-world control engineering from physical first principles in plain everyday words — built on John D. Hedengren's [*Interactive Control Engineering: Principles and Applications*](https://apmonitor.com/apps/books/) and backed by repeatable Python physics simulations (`labs/`).

> **Zero background assumed:** Start with the standalone deep-why essays in [`docs/lessons/`](docs/lessons/). The handbook, whitepaper proof table, and interactive web lessons all pull directly from those essays.
>
> **Evidence & review boundary:** The local Python simulations reproduce declared physical models on a laptop; they do not claim live-plant performance or field savings before a site-approved trial. Draft `mml/*.json` packets remain `draft_awaiting_meaning_review` (`claims_allowed: false`).

## Start Reading Here (Plain Everyday Language)

- **Deep First-Principles Essays (Single Source of Truth):** [`docs/lessons/`](docs/lessons/) — Every essay starts from scratch on a real machine, asks deep physical "Why?" questions down to bedrock, shows measured before-and-after proof, and gives an observable disproof test.
- **Plain-Language Course Handbook:** [`docs/guide/PLAIN-LANGUAGE-COURSE-HANDBOOK.md`](docs/guide/PLAIN-LANGUAGE-COURSE-HANDBOOK.md)
- **First-Principles Technical Whitepaper:** [`docs/whitepaper/CONTROL-ENGINEERING-FIRST-PRINCIPLES-WHITEPAPER.md`](docs/whitepaper/CONTROL-ENGINEERING-FIRST-PRINCIPLES-WHITEPAPER.md)
- **Conference Keynote Presentation:** [`docs/slides/CONTROL-OS-CONFERENCE-KEYNOTE-DECK.md`](docs/slides/CONTROL-OS-CONFERENCE-KEYNOTE-DECK.md)
- **Market, Startups & Patent Landscape:** [`docs/slides/CONTROL-OS-MARKET-SOTA-INVESTOR-DECK.md`](docs/slides/CONTROL-OS-MARKET-SOTA-INVESTOR-DECK.md) & [`docs/strategy/SOTA-STARTUP-PATENT-LANDSCAPE.md`](docs/strategy/SOTA-STARTUP-PATENT-LANDSCAPE.md)
- **Read-Only Platform & Deployment Runbook:** [`platform/docs/PRODUCTION-DEPLOYMENT.md`](platform/docs/PRODUCTION-DEPLOYMENT.md)

---

## Read-Only Platform Boundary

Control OS is a **read-only industrial review platform**. Its core record is one shared **Plant Case** that carries bounded CSV evidence, competing physical causes, disproof checks, human decisions, and comparable follow-up checks across shifts.

Uploaded CSV files stay inside the browser. Loop review runs locally in the browser, and all workspaces have **zero ability to write targets or move real valves**. Remote API use requires explicit per-origin opt-in and HTTPS; if offline or disabled, the verified browser engine runs the exact same physics checks locally. See the [platform north star](vision/PLATFORM-NORTH-STAR.md), [roadmap](vision/ROADMAP.md), [pilot brief](vision/PARTNER-PILOT-BRIEF.md), and [browser-to-API data-flow inventory](vision/architecture/REMOTE-DATA-FLOW.md).

---

## Real Physical Failures Explained From First Principles

| Physical Insight (`docs/lessons/`) | Blocking Limit | Measured Before-and-After Proof |
| :--- | :--- | :--- |
| [Quiet Operating Records Show the Backwards Direction](docs/lessons/01-quiet-records-hide-how-machines-move.md) | Missing test movement | Quiet daily logs gave backwards `-0.4002` (true `+2.00`); planned steps recovered `+2.10` at low level and `+4.0969` (`1.95×`) at high level. |
| [Stopping Hidden Controller Memory at a 100% Valve Wall](docs/lessons/02-stopping-hidden-memory-at-valve-walls.md) | Hard physical stops | Pinning memory at the 100% valve wall cut post-recovery surge `78.7%` (`22.24` → `4.746`) and total error `253.91` → `72.81`. |
| [Measuring Incoming Shocks Early Beats Waiting](docs/lessons/03-blocking-shocks-before-they-arrive.md) | Waiting and travel time | Early demand sensing plus a fast inner flow valve cut peak error `0.349` → `0.0248` and total error `95.0%` (`10.761` → `0.5335`). |
| [Keeping a Waiting Safety Controller Pinned to the Live Valve](docs/lessons/04-safe-emergency-takeovers-without-delay.md) | Hard physical stops | Pinning idle safety memory to the live valve cut takeover delay `12.5s` → `0.3s` and time over the `80.0` ceiling `17.3s` → `0.0s`. |
| [Exact Delay Cancellation Breaks When Pipe Flow Slows](docs/lessons/05-why-delay-predictors-break-when-flow-slows.md) | Waiting and travel time | Exact predictor cut error `21.85` → `11.71`, but a `35%` slowdown spiked swings to `83.0%`; a calm delay-safe rule held `5.0%`. |
| [Wrong Valve Pairing and Return-Pipe Surges](docs/lessons/06-matched-valve-pairing-and-recycle-waves.md) | Two moves pulling together | Wrong pairing drifted to `20.99` error vs `0.001` for matched pairing; a `+15%` feed bump grew into a `+40.37%` return-loop surge. |
| [Chasing Every Noisy End-of-Batch Reading Doubles Swings](docs/lessons/07-calm-weighted-steps-beat-noise-chasing.md) | Missing or late readings | Blending `30%` per batch held lowest error (`0.5454`) vs frozen (`3.8548`) and `100%` jumps (`0.6441`, `3.9×` rougher moves). |
| [Holding One Fixed Temperature Wastes Money](docs/lessons/08-pre-cooling-during-cheap-power-hours.md) | Wrong short-term goal | Pre-cooling in cheap hours cut daily power cost `10.13%` (`$7.752` → `$6.966`) while staying safely inside `-20.5°C` to `-16.1°C`. |
| [Turning Down a Self-Heating Reactor Causes Runaway](docs/lessons/09-why-self-heating-reactors-cannot-run-slowly.md) | Waiting and travel time | Weak cooling (`0.35`) ran away (`+50.16°C`); strong fast cooling (`1.5`, `0.1s` lag) held `0.0°C`; `1.4s` lag ran away (`+50.80°C`). |
| [Balancing True Pipe-Wall Heat Recovers 35% Safe Feed](docs/lessons/10-balancing-true-wall-heat-in-fired-heaters.md) | Hard physical stops | Balancing outside steel walls cut wall spread `52.82°C` → `14.48°C` and raised safe furnace feed `+35.04%` (`158.17` → `213.6`). |
| [Letting Slow Base Fuel Carry Steady Load](docs/lessons/11-keeping-fast-fuels-centered-with-slow-base-load.md) | Hard stops & multi-hour wait | Slow coke handoff cut fast-coal wall time `36.5h` → `5.75h`, final error `8.0°C` → `0.336°C`, and second-upset error `137.0` → `12.07`. |
| [Tracking Only Current Position Trails Chamber Wear](docs/lessons/12-tracking-both-offset-and-wear-slope-in-chip-fabs.md) | Missing or late readings | Tracking both offset and wear speed cut steady lag `+0.2623` → `-0.0011` and lowered average wafer error `0.3699` → `0.2764`. |
| [Selling Every Last Megawatt Empties Outage Backup](docs/lessons/13-holding-emergency-battery-reserves-during-price-chasing.md) | Wrong short-term goal | Profit-only dispatch hit `58.98 Hz` (`2.0 MWh` short, blackout trip); locking a `25%` reserve held `59.88 Hz` (`0.0 MWh` short). |
| [One Fixed Strength Makes 9x Cold Spray Fight Heaters](docs/lessons/14-matching-unequal-heating-and-cooling-power.md) | Hard stops & 9:1 mismatch | Scaling controller strength down `9×` on the cold-spray side cut violent heater-spray reversals from `9` down to `3`. |
| [Stacking Fresh Insulin Crashes Blood Sugar](docs/lessons/15-counting-pending-insulin-before-adding-more.md) | Missing state & one-sided risk | Counting pending active insulin cut dangerous low-sugar time (`< 70 mg/dL`) from `40.0` minutes down to `0.0` minutes (`96.35` min). |
| [Fixed Parking-Lot Steering Whipsaws at Highway Speed](docs/lessons/16-scaling-steering-strength-with-forward-speed.md) | Two moves pulling together | Fixed steering swung `10.054 m` off path at `25 m/s`; dividing steering by forward speed held `0.00 m` error at highway speed. |

---

## Repository Map

- [`docs/lessons/`](docs/lessons/) — Standalone deep-why essays explaining real machine failures from zero background.
- [`docs/whitepaper/`](docs/whitepaper/CONTROL-ENGINEERING-FIRST-PRINCIPLES-WHITEPAPER.md), [`docs/slides/`](docs/slides/), [`docs/strategy/`](docs/strategy/), [`docs/guide/`](docs/guide/) — Whitepaper, keynote presentation, market/patent landscape, and plain-language handbook.
- [`labs/`](labs/) — Repeatable pure-Python simulations (`python3 labs/run_all_labs.py --no-write` → [`data/exports/lab-verification-results.json`](data/exports/lab-verification-results.json)).
- [`platform/`](platform/) — Read-only Next.js frontend, FastAPI backend, and offline verification CLI tools.
- [`research/deep-surveys/`](research/deep-surveys/), [`mml/`](mml/), [`raw-material/`](raw-material/) — Cryptographically pinned primary course archives, frontier papers, and draft research packets.
- [`data/exports/notebooklm/`](data/exports/notebooklm/INDEX.md) — Study kit files synced to Google Drive.



## Loop Doctor historian review

Open **Loop Doctor → Loop review**. Upload a baseline CSV, map signals, review competing explanations, and record the team's actual decision. Import a comparable follow-up to measure the outcome. Labeled example exports are included in the import form. Case processing runs locally in the browser and works with the static studio. Use localhost or HTTPS for file fingerprinting. Browser storage retains summaries and review notes on the same device and origin; each browser tab keeps its own active-case selection. Ordinary case removal clears the local case and linked workspace history from this browser, while exported copies remain outside its reach.

[North star](vision/PLATFORM-NORTH-STAR.md) · [Pilot roadmap](vision/ROADMAP.md) · [CSV contract and example walkthrough](vision/north-star-products/01-loop-doctor-copilot.md)

## CSV import contract across workspaces

Loop Doctor, cross-loop/counterfactual, Drift Guardian, Safety Shield, and Economic Twin now use the same strict, quote-aware CSV parser. It handles a UTF-8 BOM, comma/semicolon/tab delimiters, CRLF line endings, quoted delimiters, escaped quotes, and multiline quoted fields. It rejects malformed quoting, duplicate or empty headers, and rows with a different column count. Numeric blank cells remain missing values and are excluded from analyses instead of becoming zero. Workspace-specific signal aliases, thresholds, and analysis rules remain distinct. Row positions and timestamp assessments refer to parsed data records after blank-line removal; canonical UTC bounds are emitted only for complete, strictly increasing timezone-aware timestamps.

## Diagnosis request bounds

Browser kernels and FastAPI apply the same limits: diagnosis series contain at most 30,000 samples; cross-loop requests contain at most 16 loops and must fit a 50-million-work budget computed from loop pairs, aligned samples and searched lag positions; RGA matrices are at most 7 × 7; and tariff dispatch remains within 4–72 hourly prices. The browser rejects inputs at the matching local analysis boundary, while FastAPI returns HTTP 422 for oversized or over-budget requests. The API also caps POST, PUT, and PATCH request bodies at 16 MiB before JSON validation. These checks bound accepted diagnosis inputs; they are not server authentication, deployment quotas, or a site resource guarantee.

## Verify a Plant Case Bundle offline

The local verifier lets a reviewer check an exported Plant Case JSON file without opening the studio. It validates the v1 schema and canonical bundle SHA-256, then independently hashes any original evidence files supplied by source ID. When a case includes the original mapping and row bounds, it also rebuilds each baseline and follow-up summary from those source rows and compares the result and registered time bounds with the case record. Summary reconstruction reads CSVs only up to the same 32 MB limit as the browser importer. It reports workspace evidence hashes missing from the source register and cases where a workspace hash maps to more than one registered source window. The tool makes no network requests and does not upload case or evidence data.

From the repository root, run:

```sh
node --experimental-strip-types platform/frontend/tools/verify-plant-case.mjs path/to/case.json
node --experimental-strip-types platform/frontend/tools/verify-plant-case.mjs path/to/case.json \
  --source "baseline-source-id=path/to/original-baseline.csv" \
  --source "followup-source-id=path/to/original-followup.csv"
```

Run once without mappings to see the bundle's source IDs and names. Supply each source mapping to verify its original bytes against the registered fingerprint and reconstruct review summaries where the bundle contains mappings and source-row bounds. The `sources` and `windowReconstruction` report sections distinguish verified evidence from missing files, missing reconstruction details, and mismatches. A separate `processAudit` section checks shadow-review timing, event ordering, action/follow-up consistency, and pending workflow state; its `consistent`, `incomplete`, or `inconsistent` status never changes the cryptographic bundle status. Historical actions that predate a recorded first review are marked as information and do not count as prospective first-check timing. Exit 0 means the bundle, supplied sources, reconstructed review windows, references, and applicable process checks passed; exit 1 means invalid bundle/source/window data or an inconsistent process timeline; exit 2 means a valid record is incomplete because source evidence or process metadata is missing. SHA-256 establishes content identity only; it does not prove authorship, site approval, or operational authorization.

## Preserve corrections as a Plant Case revision history

The offline revision-history tool wraps an existing v1 case as an origin revision, then appends corrected bundles without replacing earlier bundle contents. Each correction records a declared reviewer role, timestamp, reason, prior bundle SHA-256, and mechanically derived changed JSON paths. The history has per-revision and whole-history SHA-256 checksums and is capped at 32 MB. It does not authenticate a person, prove the origin bundle's earlier history, or establish site approval. The first wrapped v1 bundle is explicitly marked as having unknown prior authorship/history.

By default, the CLI timestamps that wrapping operation at execution time. For a controlled backfill or deterministic reproduction, `--origin-recorded-at` accepts an explicit offset-aware timestamp; correction metadata flags are reserved for later appended revisions.

## Package a Plant Case for independent audit

The v2 audit packager creates one ZIP containing a Plant Case bundle or full revision history, an audit report, and only the original CSV files you explicitly map. It checks each selected source against the registered SHA-256 before packaging and verifies the archive contents again offline. No source files are added implicitly. The manifest pins the verifier implementation and reports its Python, Node, and zlib versions; verification requires those same code hashes and runtime majors, so use this repository at the recorded implementation revision. The archive carries the evidence and mappings, not verifier code. Bundle and history files and each source are limited to 32 MB; the complete uncompressed package is limited to 256 MB.

```sh
python3 platform/frontend/tools/plant-case-audit-package.py pack path/to/case.json \
  --source baseline-source-id=path/to/baseline.csv \
  --source followup-source-id=path/to/followup.csv \
  --output path/to/case-audit.zip

python3 platform/frontend/tools/plant-case-audit-package.py verify path/to/case-audit.zip
```

For a revision history, map sources by revision, such as `--source 1:baseline-source-id=path/to/baseline.csv`; map each revision separately even when revisions refer to the same file. Exit 0 means verification passed, exit 1 means invalid data or integrity failure, and exit 2 means valid but incomplete process or source evidence. The manifest and hashes detect file and verifier changes but do not authenticate a reviewer or establish permission to share original historian data. Use the package only under the site's approved storage and transfer rules.

## Hand off a casebook across shifts

In **Loop Doctor**, use **Download full casebook handoff (JSON)** to export the ordinary cases currently stored in this browser, and **Import verified casebook JSON** to restore them on another browser. The browser validates the outer digest, every Plant Case and history, and the regenerated consolidated handoff before writing. It preflights known case, workspace-event, and revision conflicts across the full file before the first write, then applies every case under one cross-tab lock with a portfolio recovery journal. A quota failure before the journal is written makes no changes; a later failure rolls back all case, workspace, history, deletion-marker, case-list, and active-selection changes. If the browser closes during the import, the next case-history operation or load rolls the pending journal back before exposing the data. Existing local histories must be current with the casebook bundle. Study-sealed cases are kept separate.

The casebook packager puts multiple explicit ordinary Plant Case bundle files, optional matching correction histories, and one consolidated `SHIFT-HANDOFF.txt` in a ZIP. The human-readable handoff is regenerated and compared with the included case bundles at verification and extraction. Sealed shadow-evaluation records remain under their study protocol and are rejected. It verifies each nested case/history checksum before packing and again before extraction; history must end at the included bundle revision. It rejects duplicate case IDs, mismatched histories, unlisted or unsafe archive paths, tampered members, and overwrite of an existing output. Original historian CSV bytes are not stored in the browser and are never included by this tool; use the independent-audit package above when original sources are explicitly authorized and mapped.

For byte-reproducible output from the same ordered input files, pass a fixed whole-second UTC `--created-at`; ZIP member times and file permissions are normalized. Without it, the pack records the current UTC creation time. Use the same fixed time for a later audit package that embeds this casebook.

```sh
python3 platform/frontend/tools/plant-casebook-package.py pack \
  --case path/to/case-1.json --history path/to/case-1-history.json \
  --case path/to/case-2.json \
  --created-at 2026-12-05T10:00:00Z \
  --output shift-casebook.zip

python3 platform/frontend/tools/plant-casebook-package.py verify shift-casebook.zip
python3 platform/frontend/tools/plant-casebook-package.py extract shift-casebook.zip \
  --output-dir extracted-casebook
```

Import each extracted history through **Import Plant Case Revision History JSON**; for a case without a history, use **Import Plant Case Bundle JSON**. Existing conflict checks still apply case by case. The ZIP and its member hashes establish content integrity only. They do not authenticate the sender, prove a recorded action occurred, grant permission to share case data, or establish site approval. The utility requires Python 3.10+ and Node.js 22+ and limits each member to 32 MiB and total contents to 256 MiB.

## Package a casebook for independent evidence audit

When an independent reviewer needs both a multi-case handoff and original historian bytes, use the separate casebook audit package. Start from the verified casebook ZIP above. Add source files only through explicit mappings; the tool checks each file against the registered SHA-256, re-runs the bundle and revision-history auditors, and places the casebook, source bytes, and recomputable reports in one offline ZIP. Identical source bytes are stored once even when several cases or revisions reference them. The v2 manifest pins the complete verifier implementation file set and Python/Node/zlib runtime versions; verification refuses a changed implementation or runtime major, so auditors must use the recorded repository revision.

For a case with no correction history, map `CASE_ID:SOURCE_ID=PATH`. For a case with a revision history, map `CASE_ID:REVISION:SOURCE_ID=PATH` for each source and revision you are supplying. A final-revision mapping also feeds the current bundle audit. Unmapped evidence stays visible as incomplete.

To avoid transcribing opaque case and source IDs, generate a digest-pinned CSV map from the verified casebook. Fill its `path` column with source files you are authorized to include; relative paths resolve from the map file's directory. The recorded digest is checked against the selected casebook again when packaging, so a map from an earlier casebook is rejected.

For byte-reproducible archive output from the same input order and verifier runtime, supply a fixed UTC timestamp with `--created-at`. The packager normalizes ZIP timestamps and file permissions; without this option, it records the current UTC creation time.

```sh
python3 platform/frontend/tools/plant-casebook-audit-package.py template shift-casebook.zip \
  --output source-map.csv
# Fill the path column in source-map.csv with explicitly selected files.
python3 platform/frontend/tools/plant-casebook-audit-package.py pack shift-casebook.zip \
  --source-map source-map.csv \
  --created-at 2026-12-05T10:00:00Z \
  --output shift-evidence-audit.zip

python3 platform/frontend/tools/plant-casebook-audit-package.py verify shift-evidence-audit.zip
```

Verification checks the recorded auditor identity, inner casebook, every source hash, each case and revision against supplied bytes, and the stored reports. Exit 0 means complete checks passed; exit 2 means structurally valid but incomplete evidence; exit 1 means invalid content, integrity, or verifier identity. Source files are never inferred from browser storage and are included only when the operator names them. The package is unsigned: hashes verify bytes and lineage, not who created a file, where it came from, or whether the site authorized its transfer. Source and report members are limited to 32 MiB each, the embedded casebook to 256 MiB, and the complete outer package to 512 MiB.

## Package a shadow study for independent scoring

The study packager carries the frozen protocol, its freeze record, exposure CSV, full screening/enrollment ledger, Plant Case bundles, and optional source CSVs from an explicit source map. It runs the existing scorer before packaging and re-runs it during offline verification, checking protocol and analysis-dependency hashes, event chronology, complete denominators, exposure-to-case evidence, follow-up consistency, and supplied source bytes. The dependency hash covers the full frontend source tree and locked build dependencies, scorer, Plant Case/source verifier, and shared ZIP format helper. Any source change, including the packaging workflow, changes that dependency identity; repeat the local protocol freeze against the intended analysis revision before scoring new study records. Original source files are included only when named in the map. The archive does not include the scorer executable; verify it from this repository and the same analysis revision recorded by the protocol freeze.

For byte-reproducible output from the same ordered inputs and analysis runtime, pass a fixed whole-second UTC `--created-at`; ZIP member times and permissions are normalized. Without it, the package records the current UTC creation time. Use the same timestamp when reproducing an enclosing casebook audit.

```sh
python3 platform/frontend/tools/study-audit-package.py pack exposures.csv \
  --enrollment enrollment.csv --case-bundles path/to/case-bundles \
  --protocol site-protocol.md --protocol-freeze protocol-freeze.json \
  --source-map source-map.csv --created-at 2026-12-05T12:00:00Z \
  --output shadow-study-audit.zip

python3 platform/frontend/tools/study-audit-package.py verify shadow-study-audit.zip
```

Without a source map, the report clearly says original source bytes were not checked. Exit 0 means the ledger/case audit is consistent, exit 1 means integrity or consistency failure, and exit 2 means valid but incomplete evidence. A ready protocol freeze is a local hash and chronology check: it does not authenticate approvals or prove that a study was run. The study counts and adjudications remain site-governed evidence.

Current exposure rows use basis version 2, which binds the stored controller-output (`request`) mapping. The scorer preserves old v1 rows for audit continuity and reports their count separately; v1 did not bind that mapping. Updating the preregistration template changes its frozen SHA-256, so any earlier local freeze must be repeated before scoring.

From the repository root, wrap a first bundle:

```sh
node --experimental-strip-types platform/frontend/tools/plant-case-history.mjs \
  --bundle path/to/case.json --output path/to/case-history.json
```

After preparing and verifying a corrected v1 bundle, append it to the existing history. The output is a new file; the CLI refuses to overwrite any existing history:

```sh
node --experimental-strip-types platform/frontend/tools/plant-case-history.mjs \
  --bundle path/to/corrected-case.json --history path/to/case-history.json \
  --actor-role "controls engineer" \
  --reason "Corrected disposition after reviewing missing travel evidence." \
  --recorded-at 2026-12-05T09:00:00Z \
  --output path/to/case-history-revision-2.json
```

This is a local portable correction record; it does not revise frozen study rows or authorize retention/reuse. Loop Doctor lets reviewers explicitly record/download a revision history and import it into a browser. Case edits are not snapshotted automatically; record a new revision after changes that should be preserved in the correction chain. Conflicting or older local histories are rejected. Ordinary case import rejects records marked for shadow evaluation, which remain governed by their study protocol. Removing an ordinary local case also removes its local revision history, while downloaded history files remain outside browser deletion.

## Audit a complete Plant Case revision history

The history verifier validates the full revision chain and then runs the standalone bundle verifier on every revision. Supply original files per revision to verify each source fingerprint and reconstruct that revision's baseline and follow-up windows. Revision numbers are one-based; a reused file must be mapped for each revision where it appears.

```sh
node --experimental-strip-types platform/frontend/tools/verify-plant-case-history.mjs \
  path/to/case-history.json \
  --source "1:baseline=path/to/original-baseline.csv" \
  --source "2:baseline=path/to/original-baseline.csv" \
  --source "2:follow-up-1=path/to/original-followup.csv"
```

The JSON report keeps each revision's bundle digest, declared correction metadata, changed paths, source checks, process audit and window reconstruction together. Exit 0 means all supplied and applicable checks pass; exit 1 means the history, source, window or process chronology is invalid; exit 2 means valid history with missing sources or incomplete process evidence. Hashes verify content and lineage only; they do not authenticate a person, site approval, or whether an action occurred.

The timed shadow-study scorer can reconcile the full enrollment ledger and exposure CSV with exported Plant Case bundles:

```sh
python platform/frontend/tests/score_shadow_reviews.py exposures.csv \
  --enrollment enrollment.csv --case-bundles case-bundles/ \
  --source-map source-map.csv
```

For a prospective run, freeze the completed site protocol before screening, then add `--protocol-freeze freeze.json --protocol site-preregistration.md` to the scorer command. This verifies protocol/template and full analysis dependency hashes—including freeze creation and study audit package tooling—and that screening, enrollment, and exposure timestamps follow the freeze; it does not authenticate site approval.

Bundle filenames do not determine identity; the scorer links by the exact opaque case ID inside each bundle. With `--case-bundles`, every exposure's `evidence_ref` must contain at least one full `sha256:<64 hex>` token, every `sha256:` marker must be exactly 64 hexadecimal characters, and every token must be registered in that same case bundle. Each exposure also requires `exposure_basis_sha256`: the browser records a deterministic fingerprint over the frozen advice, baseline scope, and independent check before revealing the recommendation, and the scorer recomputes it from the Plant Case. This detects a row-to-case basis mismatch; it does not authenticate the reviewer or prove that advice was actually viewed. The report retains missing enrolled bundles, extra bundles, duplicate IDs, unlinked evidence references or exposure bases, ledger/follow-up mismatches, and any case where a non-comparable Drift Guardian result is paired with an `Improved` outcome. `--source-map-template` prints the required `case,source_id,path` columns; paths may be relative to the map file. Include a row for every registered source that should be independently checked. A wrong or unreadable source is invalid, and an omitted source remains visibly incomplete. Without `--source-map`, original source bytes are not opened. Exit 0 means linked records and any mapped source bytes are consistent; exit 1 means an invalid or contradictory record; exit 2 means the audit is incomplete. This local crosswalk makes no network requests and does not establish site approval or field benefit.

Run the offline contract coverage with `cd platform && make test`; this does not open a browser or build the static application.

## Running the Full-Stack Platform

The studio serves the four analysis workspaces and the read-only historian review. Start with **Loop Doctor → Upload baseline CSV** for a real export. Select **Shadow evaluation** to record an independent first check before revealing advice. **Download Plant Case Handoff (TXT)** carries baseline, follow-up, and linked workspace input fingerprints; per-source windows, coverage and data-quality limits where recorded; workspace scope with counts, excluded CSV row ranges, and a time-axis assessment with canonical UTC bounds only when offset-aware timestamps are complete and ordered; distinct controller request / selected command / measured travel signal roles; competing explanations and next checks; the independent first check; the team's disposition and action owner; follow-up reason, observed change, shift observation, drift comparability, or explicit pending status; and each linked analysis engine, package version, build revision, result evidence class, and input evidence class. A simulation or replay cannot be labeled as an observed result; the local store and Plant Case importer enforce that boundary. Unpinned builds are labeled `unreleased`. It marks workspace fingerprints that lack a matching source-register entry, including older bundles. The neighboring fleet heatmap uses simulated loops and supports diagnosis filtering in live and offline mode.

The Studio's visual foundation uses the generated Signal Desk UI static kit at `site/sd-kit`, pinned by `site/site.json`; application-specific styles and the backend source indicator are documented in the [frontend guide](platform/frontend/README.md). API calls use the configured `NEXT_PUBLIC_API_URL`, with explicit remote-traffic consent and browser-side fallbacks described above.

The [platform acceptance criteria and pilot decision](vision/ROADMAP.md) link to the public replay and case-level scores. From `platform`, `make test-evidence` reproduces the pinned public cohort predictions, overlap audit, casebook and sparse-trial scores. The event-window replay checks 130 whole-file and prefix results; other frozen cohorts retain their own denominators and limits. These historical and synthetic checks do not substitute for independent site decisions or outcomes. After building, `make test-browser` exercises offline and API journeys, refresh, import/export, comparability holds and `/pilot`; set `CONTROL_OS_BACKEND_PYTHON` to the backend interpreter when Python Playwright runs in a separate environment.

From a clean checkout at the repository root, run `CONTROL_OS_BUILD_REVISION="$(git rev-parse HEAD)" docker compose -f platform/docker-compose.yml up --build` to pin both container builds to that commit. Do not use the commit SHA for a worktree with local edits; leave the variable unset so linked analyses are honestly marked `unreleased`.
Open the public product site at http://localhost:3000, the operator studio at http://localhost:3000/studio, and the interactive API at http://localhost:8000/docs. The public pages are `/`, `/platform`, `/workspaces`, and `/trust`; `/pilot` and `/study` remain the historian review and shadow study routes.

The Compose development profile binds both ports to host loopback, runs each service without root privileges on a read-only root filesystem, drops Linux capabilities, blocks privilege escalation, and exposes service health checks. This reduces accidental LAN exposure and container write access for local evaluation. It is not an authenticated production deployment or an industrial security review; a site must separately approve identity, network policy, TLS termination, logging, patching, and data retention.

To avoid local port conflicts, set `CONTROL_OS_API_PORT` and `CONTROL_OS_STUDIO_PORT`; if changing the API port, also set `NEXT_PUBLIC_API_URL` to `http://localhost:<api-port>` before building. If a network proxy uses a private CA, set `BUILD_CA_BUNDLE_FILE` to its PEM bundle. BuildKit mounts that bundle only during dependency installation; it is not copied into the runtime images, and normal TLS verification stays enabled.

Container base images and backend Python dependencies are pinned by digest/hash for repeatable builds. `platform/backend/uv.lock` is the source of Python dependency truth, and the container installs its hash-verified runtime export only. Dependabot checks the frontend/backend Dockerfiles, npm and Python dependencies, and GitHub Actions weekly so image digest and package updates can be reviewed through ordinary pull requests.

When changing backend dependencies, edit `platform/backend/pyproject.toml` and run `make -C platform update-python-lock`; CI checks that `uv.lock` and the container's hashed runtime export still match the project definition.
CI installs the `test`, `audit`, and `verification` extras from the same lock in one hash-checked export. The verification extra supplies Playwright for browser journeys and SciPy for public replays. CI also runs `pip-audit` against the exact runtime export. Run that check locally after installing the audit extra with `uv sync --locked --extra audit` from `platform/backend`, then `uv run pip-audit --requirement requirements-runtime.txt --strict`.

## Verify an offline studio release

CI uploads the static studio with `control-os-release-manifest.json`. The manifest lists every exported file's size and SHA-256, records the frontend build revision and hashes the frontend and backend dependency inputs. On trusted push and manual runs, GitHub Actions is configured to attach GitHub OIDC/Sigstore build provenance to this manifest; pull-request runs upload an artifact for review but do not publish an attestation. The manifest's hash list covers the rest of the static files. After extracting the artifact, verify its contents against the matching checkout with:

```sh
python3 platform/scripts/offline_release_manifest.py verify \
  --artifact-dir path/to/extracted/frontend-out \
  --repository-root .
```

Without `--repository-root`, the verifier still checks every studio file but cannot compare the recorded dependency hashes to a checkout. The manifest detects content changes; GitHub provenance, when present, separately identifies the workflow identity that attested to those manifest bytes. On a recent GitHub CLI, verify an extracted manifest with `gh attestation verify control-os-release-manifest.json --repo mehtama1234/apmonitor-interactive-control-engineering-concepts-research`; keep the repository identity pinned to the expected project. A configured workflow step is not a completed hosted run, and provenance does not establish site approval or field value. The release contains the public and synthetic examples bundled with the static app, not site historian data; its runtime API behavior remains subject to the configured consent and HTTPS controls.

For native development, use Python 3.12 and Node.js 22 or later. In `platform/backend`,
create an isolated environment, install the locked runtime and test dependencies with `uv sync --locked --extra test`, adding `--extra verification` when running browser or public-replay checks, then run
`uv run uvicorn app.main:app --reload`. In a second terminal, run `npm ci`
and `npm run dev` from `platform/frontend`. Set `NEXT_PUBLIC_API_URL` before building to change the API origin.

The studio runs deterministic teaching simulations. With the API offline it reads recorded
runs from `public/demo`. To refresh these, run `uv run python export_static.py` in the backend.
From `platform`, `make dev` launches Compose, `make test` checks backend contracts, frontend units and types, discovered Python suites, and labs without rewriting the timestamped lab export,
`make test-compose` builds and smoke-checks the hardened containers, health checks, loopback bindings, API URL, and `/pilot` and `/study` routes,
and `make export-static` regenerates snapshots and builds the static studio under `frontend/out`.
Set `PYTHON` to the backend environment's interpreter when invoking Make.
For a complete offline handoff, run `make release-artifact`. This regenerates demo snapshots, builds the static studio with the declared build revision, creates its manifest, and verifies every exported file and dependency input in order. Set `CONTROL_OS_BUILD_REVISION` to a commit SHA for a clean checkout; local worktree builds default to `unreleased`. The individual `release-manifest` and `verify-release-manifest` targets remain available when the static export already exists.

To authenticate a release manifest, Plant Case, casebook, or audit ZIP with a detached signature, use `node --experimental-strip-types platform/frontend/tools/artifact-attestation.mjs`. The tool creates encrypted Ed25519 PKCS#8 keys, keeps the private key mode at `0600`, and signs the artifact's SHA-256, filename, and declared artifact kind (`plant-case-bundle`, `casebook-audit-archive`, `offline-release-manifest`, and other documented categories). When `sign` is used without `--signer-role`, it writes the compatible v2 file attestation. With `--signer-role`, it writes a v3 role-bearing attestation whose signature also binds that role. For a release manifest, `make attest-release` reads the encrypted key path from `CONTROL_OS_SIGNING_PRIVATE_KEY_FILE` and the *name* of the secret passphrase variable from `CONTROL_OS_SIGNING_PASSPHRASE_ENV`; it writes a separate `.attestation.json` file. Verify using `make verify-release-attestation` with the trusted public-key path and its independently pinned 64-character SHA-256 fingerprint. For other artifacts, pass `--artifact-kind` to `sign`; `verify` can require the same value with `--artifact-kind`. Keep private keys in an approved secret store and distribute/pin trusted public keys through a separate trusted channel. A valid signature proves that the private key signed those exact bytes under that filename and category; a v3 signature also binds the signer's declared role. It does not identify a person or site without a trusted key-to-identity/authorization record, nor prove data rights, reviewer conduct, or that recorded actions occurred. Signatures supplement rather than replace the package's internal hash and source verification.

The same tool can verify against a site-managed signer roster with `verify-policy`. Before a site root signs a roster, run `check-policy --policy POLICY.json`; `sign --artifact-kind signer-policy` repeats these semantic checks and refuses malformed or currently invalid policies. The artifact must be signed with v3 `--signer-role`, and verification requires that signed role to equal `--required-role`; the signer must also be authorized for that role and artifact kind by the roster. This prevents a verifier from relabeling the key's intent after signing. Verification also requires the exact policy SHA-256 to be pinned out of band, the policy file's detached `signer-policy` attestation, and the root public key plus independently pinned root fingerprint. The policy scopes signer fingerprints to opaque principal IDs, roles, artifact kinds, and validity/revocation state. Use the CLI usage output for the required paths and flags. This is an offline verifier primitive: it does not distribute or refresh policy, establish that a root belongs to a site, authenticate the principal crosswalk, provide trusted signing time, or enforce policy inside case capture, `/pilot`, or `/study`. Site operators must own root custody, policy issuance, digest distribution, rotation, expiry and revocation handling before treating any principal as site-authorized. A policy digest pin must be updated through a separate trusted channel when policy changes.

The portable JSON Schema contracts for [Plant Case Bundle v1](platform/schemas/plant-case-v1.schema.json), [Plant Case History v1](platform/schemas/plant-case-history-v1.schema.json), [paired shadow-review study case v2](platform/schemas/shadow-review-study-case-v2.schema.json), [v2 attestations](platform/schemas/artifact-attestation-v2.schema.json), [role-bearing v3 attestations](platform/schemas/artifact-attestation-v3.schema.json), and the [v1 signer policy](platform/schemas/signer-policy-v1.schema.json) are maintained beside their verifier contracts. They check portable record shape; checksums, case lineage, cross-workspace consistency, follow-up recomputation, assignment commitments, session chronology, cryptographic key matching, cross-field time windows, policy freshness, and root trust still require verifier or site-governance checks. Plant Case schema migration remains explicit future work; v1 records are not silently upgraded.

The [proposed site trust operations runbook](vision/architecture/SITE-TRUST-OPERATIONS.md) describes the bootstrap and lifecycle decisions a site would need to own before using signer policy for a real workflow. It is a review document, not an implemented policy service or approved partner procedure.

For one complete readiness run, execute `make verify-platform` from `platform/`. It runs dependency lock/security checks, `test`, `test-browser`, `test-evidence`, `test-compose`, and `release-artifact` in order, stopping on the first failure. The dependency gate checks the Python lock/export, audits the backend runtime requirements, and runs `npm audit` against the frontend lock. It writes an unsigned JSON receipt and per-step logs under `platform/verification/`. The receipt binds the base commit and a digest of tracked and non-ignored worktree inputs, records step exit codes, durations, and log hashes, and names the exact offline release manifest by SHA-256. Dirty worktrees are supported and identified by that digest. Passing these software gates does not establish site approval, partner usefulness, or field efficacy.

## Website

`site/index.html` is the course's start page, built from the signal-desk-ui kit: one page for each unit, a sources page
with every number, its source and where in it, and the kit's own CSS, one script and fonts in `site/sd-kit/`. It makes
no network request.

To rebuild it, with a signal-desk-ui checkout beside this one (run `npm ci` there once):

```bash
scripts/build_site_from_kit.sh ../signal-desk-ui
```

Open `site/index.html` in a browser; the folder also works from any static host. `site/site.json` records the kit
commit and the export date.
