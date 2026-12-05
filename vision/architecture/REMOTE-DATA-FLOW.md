# Browser-to-API data-flow inventory

**Status:** Source-level review of the current worktree, prepared for site-readiness review. It is not a deployment security audit, site approval, or proof of how a particular server logs or retains requests.

## Scope and conclusion

The studio defaults to `http://localhost:8000`. A build can set `NEXT_PUBLIC_API_URL` to another origin. Diagnosis requests to a remote origin require a per-origin browser opt-in and HTTPS; when that opt-in is absent, the diagnosis kernels run in the browser. Before any diagnosis request, the shared adapter checks the route against a field allowlist: unknown routes, extra top-level fields, non-finite values, and malformed cross-loop entries are kept in-browser and use the offline kernel. It then rebuilds the body from only approved data fields and serializes that copy without invoking caller-provided `toJSON` hooks. Generic catalog and demonstration traffic has a separate per-origin browser opt-in and requires HTTPS for a remote origin. Consent is stored per origin when browser storage is available; an explicit current-session choice overrides stale storage, so an off choice remains off if removal fails. When storage is available, browser tabs share the saved preference and storage events refresh open controls; revoking demo consent in another tab closes the simulator WebSocket and prevents future requests. Revocation cannot recall a request already in flight or data already received by a server. The simulator WebSocket is not opened for an insecure or non-opted-in remote origin. The uploaded historian CSV is parsed in the browser and the diagnosis adapter sends only allowlisted JSON arrays and numeric settings, not the original CSV file.

The general `request()` helper and simulation WebSocket do not use the remote-diagnosis opt-in; remote use requires a separate opt-in for synthetic demo traffic. Current callers use these routes for catalog metadata, generated lab demonstrations, simulated fleet data, and simulated fault injection. Their payloads are not historian exports or Plant Case records. A site deployment must still identify the configured origin and verify that these routes remain demo-only. Do not pass site-derived values through these generic routes without a separately reviewed and approved data path.

This inventory describes browser code only. It does not establish server authentication, access control, request-body logging, observability, backups, retention, deletion, subprocessors, hosting region, or any reverse-proxy behavior. A site must review those controls for the actual deployed endpoint before authorizing any operating data.

## Diagnosis routes and request fields

| Route | Browser JSON fields sent to a configured API | Source handling and limits |
| --- | --- | --- |
| `POST /api/v1/diagnose/rga` | `G` (a 2 × 2 gain matrix), `feed_step_pct` | The gain matrix is user-edited in the browser; no historian file or case ID is sent. |
| `POST /api/v1/diagnose/cross-loop` | `loops` (object keyed by loop/tag labels; each entry has aligned `pv[]` and `sp[]` arrays), `max_lag` | CSV parsing, filtering, timestamp alignment, and array construction happen in the browser. The raw CSV, timestamps, source filename, source hash, and Plant Case ID are not fields in this request. Loop/tag labels are sent as object keys. |
| `POST /api/v1/diagnose/counterfactual` | `upstream_pv[]`, `downstream_pv[]`, `downstream_sp[]`, `lead_samples`, `safety_hi`, `u_min`, `u_max` | The browser selects source and target loops and constructs the arrays from the local CSV. The separate `sp[]` overlay array is removed before the request. Source/target names, timestamps, raw CSV, source hash, and Plant Case ID are not fields in this request. |
| `POST /api/v1/diagnose/drift` | `baseline_pv[]`, `baseline_sp[]`, `current_pv[]`, `current_sp[]`, and, when available as a pair, `baseline_op[]`, `current_op[]` | The two source windows are parsed in the browser. The request contains no original CSV, timestamps, loop name, source filename, source hash, or Plant Case ID. |
| `POST /api/v1/diagnose/safety-shield` | `pv[]`, `sp[]`, `safety_hi`, `tau`, `alpha`, `u_min`, `u_max` | Arrays are the selected safety-audit inputs. Browser-local source names, source hashes, Plant Case IDs, and uploaded file contents are not request fields. |
| `POST /api/v1/diagnose/economic-dispatch` | `prices[]`, `soc`, `reserve`, `max_move`, `ramp`, `contingency_hour`, `contingency_draw` | The request contains the tariff values and model settings used by the calculation; it does not contain a Plant Case ID or uploaded tariff filename. |

The diagnosis transport has a 3.5-second timeout. A remote request is attempted only when the API origin is HTTPS, remote diagnosis is enabled for that origin, and the route-specific outbound field contract passes. Network failure, server error, unallowlisted request, or incompatible response can use the local TypeScript kernel. Reached HTTP 4xx validation errors are shown to the user and are not hidden by offline recomputation. Case history records the API host class, whether a request was attempted, engine revision, and fallback reason; it does not record the hostname or request body. For configured API execution, the route label is "Configured diagnosis API". Version and revision come from response headers and are explicitly marked in the case and handoff as API-reported metadata, not independently authenticated build identity. Offline execution instead records the frontend package/build metadata source. The original metadata source remains in the Plant Case JSON across import/export.

## Other current API traffic

These current callers use the configured API origin without the remote-diagnosis opt-in. A separate browser preference gates remote synthetic demo traffic. Generic HTTP requests and the simulator WebSocket also require HTTPS for a remote origin. Their browser payloads are limited to the application demonstrations described here; this is separate from the six diagnosis routes above.

| Route or channel | Browser traffic | Current purpose |
| --- | --- | --- |
| `GET /api/v1/catalog/overview` | No user-provided request fields | Load catalog metadata; the browser can fall back to a local snapshot. |
| `GET /api/v1/sandbox/{lab}/run` and `POST /api/v1/sandbox/{lab}/run` | Lab identifier in the path; the POST sends a `params` object containing the selected demonstration parameter and value | Load or rerun a deterministic lab demonstration. The browser can fall back to a local snapshot on initial load. |
| `GET /api/v1/diagnose/fleet-demo` | No user-provided request fields | Load generated simulated fleet rows; the browser can fall back to a local snapshot. |
| `WebSocket /ws/stream/{lab}` | Lab identifier in the path; browser may send `{ "action": "inject_fault", "type": <simulated fault label> }` and receives simulation ticks | Update the interactive simulator. This changes only the demonstration stream, not plant equipment. |

If the configured origin is remote, these demonstration calls reach it only after the separate synthetic-demo opt-in. The current payloads are synthetic lab controls and fault labels, and the interface discloses this separate flow. Remote calls use HTTPS; insecure or non-opted-in remote requests and WebSocket connections are blocked in the browser. Before a site trial, confirm the deployed endpoints contain no site-derived data and review the configured host and these demonstration requests, or disable the demonstration traffic in the site build. Keep any future site-derived fields out of these generic routes unless a distinct approved path is designed.

## Site review checklist

Before prospective use, the site and deployer should record:

- the exact API origin, hosting region, route list, and any proxy or service that receives requests;
- whether the deployment uses the six diagnosis routes, the four demonstration routes above, or neither;
- the precise fields allowed for each workspace and whether tag labels or other site identifiers are present;
- server authentication, request-body and metadata logging, observability access, retention, deletion, backups, and subprocessors;
- the HTTPS requirement and the person or role authorized to enable each browser sharing preference for that origin;
- offline fallback behavior and confirmation that no queued retry sends inputs after the user disables sharing;
- the site-approved source retention, case export, and withdrawal rules.

Browser opt-in is a transport preference, not data authorization. Site approval must name the purpose, units, data fields, endpoint, reviewers, retention, export and withdrawal rules. The platform remains read-only decision support; the simulator's fault injection is not a plant command path.

## Source pins

Hashes cover the complete current source files. Inspection scope is limited to the request-origin, request-payload, local parsing, consent and network-call sections named below; this inventory is not a complete review of the files.

| Source | SHA-256 | Inspection scope |
| --- | --- | --- |
| `platform/frontend/src/lib/api.ts` | `6e621c26cf338a312873f2d8864baa809cbbe8dcbbff72d3617e44a7d9aeb516` | `selected_sections_read` — API origin, separate diagnosis and demo consent, storage-failure-safe revocation, cross-tab consent refresh, HTTPS transport, runtime-frozen route-specific diagnosis field contract (checked against FastAPI OpenAPI by `test_frontend_remote_allowlist_parity.py`), sanitized body reconstruction, hook-free serialization, explicit build-metadata source and configured-endpoint execution labels. |
| `platform/frontend/src/app/page.tsx` | `24460f25d7700ef5cc52ef383041a025989eb6596b8d830a6d9c6d8af55b453c` | `selected_sections_read` — configured origin, catalog/lab requests, simulator WebSocket, cross-tab consent refresh, separate consent controls, rerun parameters, and explicit cross-loop label/payload disclosure. |
| `platform/frontend/src/components/FleetTriage.tsx` | `655b421c2cb94e8d58eb0f5a1825cc10f8bdb7346f59634b5f140acfbdfabb30` | `complete_source_read` — fleet demo request and local snapshot fallback. |
| `platform/frontend/src/components/LoopDoctorView.tsx` | `ddd122b8605f0c52542fb330c34f843646cfefdd3c0f2ba8720385f78e2c410d` | `selected_sections_read` — RGA payload, adapter call, configured API execution label and provenance source recording. |
| `platform/frontend/src/components/UnitCrossLoop.tsx` | `6c75aa520d5e0516dfd5787040b03df9ff1588bf4afa3cdff79ab1b70fe691c3` | `selected_sections_read` — cross-loop and counterfactual request construction; configured API execution labels and provenance recording. |
| `platform/frontend/src/components/DriftGuardianView.tsx` | `aaf5719210dc8abfc03cc46078889cff247d3770e9b37c3e3f453949ae4cd5d9` | `selected_sections_read` — drift request construction, persisted audit provenance and configured API label. |
| `platform/frontend/src/components/SafetyShieldView.tsx` | `a6e0fa60e9c3955f1c3168f3fb5f1f3059f00307f6c48e6b0173ce75d0cfee21` | `selected_sections_read` — safety-shield request construction, configured API label and provenance source recording. |
| `platform/frontend/src/components/EconomicTwinView.tsx` | `1da9e63ef5bd920fea1313c419a4a266a5ffd03aa3cc72bf37b1b9b146d6f5bc` | `selected_sections_read` — economic-dispatch request construction, configured API label and provenance source recording. |
| `platform/frontend/src/lib/multiLoop.ts` | `4b932595e8f01377ddca8306f6c8023265b136f02b2f0b98bb5a8f59b365e3c4` | `selected_sections_read` — CSV-to-cross-loop and counterfactual payload builders. |
| `platform/frontend/src/lib/driftAudit.ts` | `40249e3495d31c6e5724327b99e53022bfb93a5aa73496776d421fb638ddbf01` | `selected_sections_read` — CSV-to-drift payload builder. |
| `platform/frontend/src/components/HistorianReview.tsx` | `c581219533828141f90e026dfe54511a67ea64b728493b0b808a59f070dbaca4` | `selected_sections_read` — Plant Case event review, configured API execution label, and API-versus-frontend metadata source disclosure. |
| `platform/frontend/src/lib/plantCase.ts` | `743e02e7202c19a96f4b4935b6e08b5b37b61548d1b778e96c29694566235b2d` | `selected_sections_read` — workspace-event validation and generated TXT handoff execution label and provenance disclosure. |
| `platform/frontend/src/lib/caseWorkspaceStore.ts` | `b619f654bd8ea8ba04cc597ebdaa4109900171cc86f45c69db45002f997687bb` | `selected_sections_read` — append-only workspace event schema and runtime validation for engine metadata source. |
| `platform/frontend/src/lib/diagnosisRejection.ts` | `5b5b6077b7c62e8332c4ca8ed19f58a576eb261afd3490957806f8c5bc6491a7` | `complete_source_read` — rejected API attempts retain configured endpoint metadata source without response bodies. |
