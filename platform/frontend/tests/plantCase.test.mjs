import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  assertPlantCaseBundleSize,
  canonicalPlantCaseJson,
  createPlantCaseBundle,
  parsePlantCaseBundle,
  plantCaseHandoff,
  plantCaseHistorySchema,
  plantCaseSchema,
  verifyPlantCaseBundle,
} from "../src/lib/plantCase.ts";

const hash = "a".repeat(64);

test("published Plant Case and correction-history schemas match the portable contracts", async () => {
  const caseSchema = JSON.parse(await readFile(new URL("../../schemas/plant-case-v1.schema.json", import.meta.url), "utf8"));
  const historySchema = JSON.parse(await readFile(new URL("../../schemas/plant-case-history-v1.schema.json", import.meta.url), "utf8"));
  assert.equal(caseSchema.properties.schema.const, plantCaseSchema);
  assert.deepEqual(caseSchema.properties.workspaces.required, ["crossLoop", "drift", "safety", "economic"]);
  assert.deepEqual(caseSchema.properties.workspaces.properties.drift, { $ref: "#/$defs/workspaceState" });
  assert.equal(historySchema.properties.schema.const, plantCaseHistorySchema);
  assert.deepEqual(historySchema.$defs.revision.properties.bundle, { $ref: "plant-case-v1.schema.json" });
  assert.deepEqual(historySchema.$defs.revision.properties.changedPaths.items.pattern, "^/");
});

test("Plant Case bundle imports enforce the bounded file size before parsing", () => {
  assert.equal(assertPlantCaseBundleSize(32_000_000), undefined);
  assert.throws(() => assertPlantCaseBundleSize(32_000_001), /under 32 MB/);
  assert.throws(() => assertPlantCaseBundleSize(Number.POSITIVE_INFINITY), /under 32 MB/);
  assert.throws(() => assertPlantCaseBundleSize(-1), /under 32 MB/);
});

function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
}

async function reseal(bundle) {
  const { bundleSha256: _previous, ...unsigned } = bundle;
  const bytes = new TextEncoder().encode(canonical(unsigned));
  const raw = await crypto.subtle.digest("SHA-256", bytes);
  return { ...unsigned, bundleSha256: Array.from(new Uint8Array(raw), (byte) => byte.toString(16).padStart(2, "0")).join("") };
}

test("Plant Case Bundle seals portable records and verifies the digest", async () => {
  const bundle = await createPlantCaseBundle({
    caseId: "case-17",
    createdAt: "2026-12-03T12:00:00.000Z",
    sources: [{ id: "baseline", name: "baseline.csv", sha256: hash }],
    record: { decision: "monitor", nested: { z: 1, a: 2 } },
    workspaces: { drift: {
      status: "inconclusive", recordedAt: "2026-12-03T12:01:00.000Z",
      sourceSha256: [hash, "b".repeat(64)], execution: "offline-kernel",
      result: { latest: { comparable: false }, history: [{
        id: "drift-audit-1", workspace: "drift", recordedAt: "2026-12-03T12:01:00.000Z",
        status: "inconclusive", execution: "offline-kernel", evidenceClass: "historical",
        fallbackReason: "insecure-remote-api", apiHostClass: "remote", apiRequestAttempted: false,
        sourceSha256: [hash, "b".repeat(64)], result: { comparable: false },
      }] },
    } },
  });
  assert.equal(bundle.schema, "control-os.plant-case.v1");
  assert.equal(bundle.workspaces.drift.status, "inconclusive");
  assert.equal(bundle.workspaces.safety.status, "not_run");
  assert.match(bundle.bundleSha256, /^[a-f0-9]{64}$/);
  assert.equal(await verifyPlantCaseBundle(bundle), true);
  assert.equal(await verifyPlantCaseBundle(JSON.parse(JSON.stringify(bundle))), true);
  const imported = await parsePlantCaseBundle(canonicalPlantCaseJson(bundle));
  assert.equal(imported.caseId, bundle.caseId);
  assert.match(canonicalPlantCaseJson(bundle), /"bundleSha256"/);
  assert.match(plantCaseHandoff(bundle), /Source evidence/);
  assert.match(plantCaseHandoff(bundle), /source payloads are not embedded/i);
  assert.match(plantCaseHandoff(bundle), /approved storage policy/i);
  assert.match(plantCaseHandoff(bundle), /insecure-remote-api/);
  assert.match(plantCaseHandoff(bundle), new RegExp(bundle.bundleSha256));
  assert.match(plantCaseHandoff(bundle), /content integrity only; no author signature or site-approval proof/i);
});

test("Plant Case handoff names a rejected API attempt after a later successful result", async () => {
  const rejected = {
    id: "safety-rejected-1", workspace: "safety", recordedAt: "2026-12-03T12:01:00.000Z",
    status: "failed", execution: "fastapi", evidenceClass: "unavailable", inputEvidenceClass: "historical",
    inputEvidenceClassBasis: "reviewer-declared historian export", sourceSha256: [hash],
    engine: "Configured diagnosis API · safety-shield", engineVersion: "0.1.0", engineRevision: "build-1",
    engineMetadataSource: "configured-api-headers",
    apiHostClass: "local", apiRequestAttempted: true,
    assumptions: { source: "followup.csv", inputScope: "24 aligned samples" },
    result: { outcome: "request_rejected", route: "safety-shield", httpStatus: 422 },
  };
  const completed = {
    id: "safety-completed-1", workspace: "safety", recordedAt: "2026-12-03T12:02:00.000Z",
    status: "completed", execution: "offline-kernel", evidenceClass: "simulated", inputEvidenceClass: "historical",
    inputEvidenceClassBasis: "reviewer-declared historian export", sourceSha256: [hash],
    engine: "TypeScript diagnosis kernel · safety-shield", engineVersion: "0.1.0", engineRevision: "build-1",
    assumptions: { source: "followup.csv", inputScope: "24 aligned samples" },
    result: { controlOsViolations: 0 },
  };
  const bundle = await createPlantCaseBundle({
    caseId: "case-rejected-diagnosis",
    createdAt: "2026-12-03T12:00:00.000Z",
    sources: [{ id: "followup", name: "followup.csv", sha256: hash }],
    record: {},
    workspaces: { safety: {
      status: "completed", recordedAt: completed.recordedAt, sourceSha256: [hash], execution: "offline-kernel",
      result: { latest: completed.result, history: [rejected, completed] },
    } },
    workspaceEventOrder: [rejected.id, completed.id],
  });
  const handoff = plantCaseHandoff(bundle);
  assert.match(handoff, /safety · 2026-12-03T12:01:00\.000Z · failed · configured API · request rejected HTTP 422/i);
  assert.match(handoff, /safety · 2026-12-03T12:01:00\.000Z · failed .* request rejected HTTP 422/i);
  assert.match(handoff, /diagnosis result unavailable · input evidence historical/i);
  assert.match(handoff, /metadata reported by configured API; not independently authenticated/i);
  const portable = await parsePlantCaseBundle(canonicalPlantCaseJson(bundle));
  assert.equal(portable.workspaces.safety.result.history[0].engineMetadataSource, "configured-api-headers");
});

test("Plant Case Bundle verification detects edits and rejects missing source hashes", async () => {
  const bundle = await createPlantCaseBundle({
    caseId: "case-18",
    createdAt: "2026-12-03T12:00:00.000Z",
    sources: [{ id: "baseline", name: "baseline.csv", sha256: hash }],
    record: { action: "inspect" },
  });
  assert.equal(await verifyPlantCaseBundle({ ...bundle, record: { action: "retune" } }), false);
  await assert.rejects(parsePlantCaseBundle(JSON.stringify({ ...bundle, record: { action: "retune" } })), /does not verify/);
  await assert.rejects(createPlantCaseBundle({
    caseId: "case-timezone-free",
    createdAt: "2026-12-03T12:00:00",
    sources: [{ id: "baseline", name: "baseline.csv", sha256: hash }],
    record: {},
  }), /ISO-compatible/);
  await assert.rejects(createPlantCaseBundle({
    caseId: "case-19",
    createdAt: "2026-12-03T12:00:00.000Z",
    sources: [{ id: "baseline", name: "baseline.csv", sha256: "bad" }],
    record: {},
  }), /SHA-256/);
});

test("Plant Case handoff warns when a workspace fingerprint maps to multiple source windows", async () => {
  const bundle = await createPlantCaseBundle({
    caseId: "case-ambiguous-source-window",
    createdAt: "2026-12-03T12:00:00.000Z",
    sources: [
      { id: "baseline-window", name: "historian.csv", sha256: hash, window: { firstSample: 1, lastSample: 24, sourceSamples: 100 } },
      { id: "followup-window", name: "historian.csv", sha256: hash, window: { firstSample: 75, lastSample: 100, sourceSamples: 100 } },
    ],
    record: {},
    workspaces: { drift: {
      status: "completed", recordedAt: "2026-12-03T12:01:00.000Z",
      sourceSha256: [hash], execution: "offline-kernel",
      result: { latest: { comparable: true }, history: [{
        id: "drift-window-ambiguous", workspace: "drift", recordedAt: "2026-12-03T12:01:00.000Z",
        status: "completed", execution: "offline-kernel", evidenceClass: "historical",
        sourceSha256: [hash], result: { comparable: true },
      }] },
    } },
  });
  const handoff = plantCaseHandoff(bundle);
  assert.match(handoff, /multiple registered windows/i);
  assert.match(handoff, new RegExp(hash));
});

test("Plant Case handoff only attaches quality counts to a unique matching source fingerprint", async () => {
  const firstHash = "1".repeat(64);
  const secondHash = "2".repeat(64);
  const bundle = await createPlantCaseBundle({
    caseId: "case-quality-lineage",
    createdAt: "2026-12-03T12:00:00.000Z",
    sources: [
      { id: "followup", name: "followup.csv", sha256: secondHash },
      { id: "baseline", name: "baseline.csv", sha256: firstHash },
    ],
    record: { review: { checks: [{ evidence: {
      sha256: firstHash,
      window: { autoCount: 3, count: 4, coverage: 0.75, badCount: 1, feedbackCount: 4 },
    } }] } },
  });
  const handoff = plantCaseHandoff(bundle);
  const followup = handoff.slice(handoff.indexOf("followup.csv"), handoff.indexOf("baseline.csv"));
  const baseline = handoff.slice(handoff.indexOf("baseline.csv"));
  assert.match(followup, /usable AUTO sample count unavailable/);
  assert.match(baseline, /3 usable AUTO samples of 4/);
});

test("Plant Case import rejects malformed nested records even with a recomputed digest", async () => {
  const bundle = await createPlantCaseBundle({
    caseId: "case-20",
    createdAt: "2026-12-03T12:00:00.000Z",
    sources: [{ id: "baseline", name: "baseline.csv", sha256: hash, window: { firstSample: 1, lastSample: 24, sourceSamples: 24 } }],
    record: { decision: "open" },
  });
  const invalidSource = await reseal({ ...bundle, sources: [{ ...bundle.sources[0], sha256: "bad" }] });
  const duplicateSourceId = await reseal({ ...bundle, sources: [
    bundle.sources[0], { ...bundle.sources[0], id: " baseline " },
  ] });
  const timezoneFreeCreatedAt = await reseal({ ...bundle, createdAt: "2026-12-03T12:00:00" });
  const invalidCalendarWindow = await reseal({ ...bundle, sources: [{
    ...bundle.sources[0], window: { start: "2026-02-30T12:00:00Z", end: "2026-03-02T12:00:00Z" },
  }] });
  const invalidWindow = await reseal({ ...bundle, sources: [{ ...bundle.sources[0], window: { firstSample: 24, lastSample: 1, sourceSamples: 24 } }] });
  const invalidWorkspace = await reseal({ ...bundle, workspaces: { ...bundle.workspaces, safety: { status: "trusted" } } });
  for (const malformed of [invalidSource, duplicateSourceId, timezoneFreeCreatedAt, invalidCalendarWindow, invalidWindow, invalidWorkspace]) {
    assert.equal(await verifyPlantCaseBundle(malformed), false);
    await assert.rejects(parsePlantCaseBundle(JSON.stringify(malformed)), /missing required case fields/);
  }
});

test("Plant Case rejects completed workspace summaries that cannot be restored as events", async () => {
  await assert.rejects(createPlantCaseBundle({
    caseId: "case-duplicate-source-id",
    createdAt: "2026-12-03T12:00:00.000Z",
    sources: [
      { id: "baseline", name: "baseline.csv", sha256: hash },
      { id: " baseline ", name: "second.csv", sha256: "b".repeat(64) },
    ],
    record: {},
  }), /v1 contract/);
  await assert.rejects(createPlantCaseBundle({
    caseId: "case-21",
    createdAt: "2026-12-03T12:00:00.000Z",
    sources: [{ id: "baseline", name: "baseline.csv", sha256: hash }],
    record: {},
    workspaces: { drift: { status: "completed", execution: "offline-kernel", result: { comparable: true } } },
  }), /v1 contract/);
});

test("Plant Case rejects workspace summaries that disagree with their event history", async () => {
  const bundle = await createPlantCaseBundle({
    caseId: "case-22",
    createdAt: "2026-12-03T12:00:00.000Z",
    sources: [{ id: "baseline", name: "baseline.csv", sha256: hash }],
    record: {},
    workspaces: { safety: {
      status: "completed", recordedAt: "2026-12-03T12:01:00.000Z",
      sourceSha256: [hash], execution: "offline-kernel",
      result: { latest: { violations: 0 }, history: [{
        id: "safety-1", workspace: "safety", recordedAt: "2026-12-03T12:01:00.000Z",
        status: "completed", execution: "offline-kernel", evidenceClass: "historical",
        sourceSha256: [hash], result: { violations: 0 },
      }] },
    } },
  });
  const inconsistent = await reseal({
    ...bundle,
    workspaces: { ...bundle.workspaces, safety: { ...bundle.workspaces.safety, status: "failed" } },
  });
  assert.equal(await verifyPlantCaseBundle(inconsistent), false);
  await assert.rejects(parsePlantCaseBundle(JSON.stringify(inconsistent)), /missing required case fields/);
});

test("Plant Case rejects invalid declared action targets on import", async () => {
  const valid = await createPlantCaseBundle({
    caseId: "case-action-target",
    createdAt: "2026-12-03T12:00:00.000Z",
    sources: [{ id: "baseline", name: "baseline.csv", sha256: hash }],
    record: { review: { action: { owner: "Shift engineer", taken: "Inspect", target: 20 } } },
  });
  for (const target of [-1, 0, 100.01, "20"]) {
    const malformed = await reseal({
      ...valid,
      record: { review: { action: { owner: "Shift engineer", taken: "Inspect", target } } },
    });
    assert.equal(await verifyPlantCaseBundle(malformed), false);
    await assert.rejects(parsePlantCaseBundle(JSON.stringify(malformed)), /missing required case fields/);
  }
});

test("Plant Case recomputes follow-up status and measured change from the recorded windows", async () => {
  const baselineWindow = {
    sampleOrder: false, identified: true, loop: "PIC-204", start: 100, end: 200,
    duration: 100, cadence: 5, count: 20, autoCount: 20, qualityMapped: true, coverage: 1,
    grade: "A", load: { min: 10, max: 10, median: 10 }, sp: { min: 50, max: 50, median: 50 }, mae: 10,
  };
  const followupWindow = { ...baselineWindow, start: 400, end: 500, mae: 5 };
  const review = {
    id: "case-outcome-integrity",
    baseline: { sha256: hash, unit: "kPa", loadUnit: "t/h", window: baselineWindow },
    action: { owner: "Shift engineer", taken: "Inspect", time: 300, target: 40 },
    checks: [{
      evidence: { sha256: "b".repeat(64), unit: "kPa", loadUnit: "t/h", window: followupWindow },
      outcome: { status: "Improved", reason: "Metric target met.", change: 50 },
    }],
  };
  const bundle = await createPlantCaseBundle({
    caseId: review.id, createdAt: "2026-12-03T12:00:00.000Z",
    sources: [
      { id: "baseline", name: "baseline.csv", sha256: hash },
      { id: "follow-up", name: "follow-up.csv", sha256: "b".repeat(64) },
    ],
    record: { review },
  });
  assert.equal(await verifyPlantCaseBundle(bundle), true);

  for (const outcome of [
    { status: "Inconclusive", reason: "Changed label", change: 50 },
    { status: "Improved", reason: "Changed metric", change: 60 },
  ]) {
    const altered = await reseal({ ...bundle, record: { review: { ...review,
      checks: [{ ...review.checks[0], outcome }],
    } } });
    assert.equal(await verifyPlantCaseBundle(altered), false);
    await assert.rejects(parsePlantCaseBundle(JSON.stringify(altered)), /missing required case fields/);
  }

  const nonComparable = {
    ...review,
    checks: [{ ...review.checks[0],
      driftAudit: { result: { comparable: false, plainExplanation: "Operating regime changed." } },
      outcome: { status: "Inconclusive", reason: "Operating regime changed.", change: 50 },
    }],
  };
  const gated = await createPlantCaseBundle({
    caseId: review.id, createdAt: "2026-12-03T12:00:00.000Z",
    sources: [
      { id: "baseline", name: "baseline.csv", sha256: hash },
      { id: "follow-up", name: "follow-up.csv", sha256: "b".repeat(64) },
    ],
    record: { review: nonComparable },
  });
  assert.equal(await verifyPlantCaseBundle(gated), true);
});

test("Plant Case rejects observed result claims from simulation or replay executions", async () => {
  for (const execution of ["simulation", "replay"]) {
    await assert.rejects(createPlantCaseBundle({
      caseId: `case-overclaimed-${execution}`,
      createdAt: "2026-12-03T12:00:00.000Z",
      sources: [{ id: "baseline", name: "baseline.csv", sha256: hash }],
      record: {},
      workspaces: { safety: {
        status: "completed", recordedAt: "2026-12-03T12:01:00.000Z", sourceSha256: [hash], execution,
        result: { latest: { violations: 0 }, history: [{
          id: `safety-${execution}`, workspace: "safety", recordedAt: "2026-12-03T12:01:00.000Z",
          status: "completed", execution, evidenceClass: "observed", sourceSha256: [hash], result: { violations: 0 },
        }] },
      } },
    }), /v1 contract/);
  }
});
