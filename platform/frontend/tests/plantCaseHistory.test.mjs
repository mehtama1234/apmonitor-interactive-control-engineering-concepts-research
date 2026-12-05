import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appendPlantCaseCorrection,
  createPlantCaseHistory,
  parsePlantCaseHistory,
  verifyPlantCaseHistory,
  createPlantCaseBundle,
} from "../src/lib/plantCase.ts";

async function bundle(record, caseId = "case-a") {
  return createPlantCaseBundle({
    caseId,
    createdAt: "2026-12-05T08:00:00.000Z",
    sources: [],
    record,
  });
}

test("Plant Case history wraps v1 without claiming its original author or prior history", async () => {
  const initial = await bundle({ review: { disposition: "open" } });
  const history = await createPlantCaseHistory(initial, { recordedAt: "2026-12-05T08:00:00.000Z" });
  assert.equal(history.schema, "control-os.plant-case-history.v1");
  assert.equal(history.revisions.length, 1);
  assert.equal(history.revisions[0].change.actorRole, "unattributed");
  assert.match(history.revisions[0].change.reason, /prior revision history and authenticated authorship are unavailable/);
  assert.equal(history.revisions[0].supersedesBundleSha256, null);
  assert.equal(await verifyPlantCaseHistory(history), true);
  assert.equal((await parsePlantCaseHistory(JSON.stringify(history))).historySha256, history.historySha256);
});

test("a correction appends an immutable bundle with explicit parent and derived changed fields", async () => {
  const initial = await bundle({ review: { disposition: "open", notes: "operator observation" } });
  const history = await createPlantCaseHistory(initial, { recordedAt: "2026-12-05T08:00:00.000Z" });
  const corrected = await bundle({ review: { disposition: "inconclusive", notes: "operator observation" } });
  const next = await appendPlantCaseCorrection(history, corrected, {
    recordedAt: "2026-12-05T09:00:00.000Z",
    actorRole: "controls engineer",
    reason: "Correct disposition after reviewing the missing travel evidence.",
  });
  assert.equal(next.revisions.length, 2);
  assert.equal(next.revisions[0].bundle.bundleSha256, initial.bundleSha256);
  assert.equal(next.revisions[1].supersedesBundleSha256, initial.bundleSha256);
  assert.deepEqual(next.revisions[1].changedPaths, ["/record/review/disposition"]);
  assert.equal(next.revisions[1].change.actorRole, "controls engineer");
  assert.equal(await verifyPlantCaseHistory(next), true);
  assert.equal((await parsePlantCaseHistory(JSON.stringify(next))).revisions.length, 2);
});

test("correction refuses a different case, unchanged content, and unreviewable attribution", async () => {
  const initial = await bundle({ review: { disposition: "open" } });
  const history = await createPlantCaseHistory(initial, { recordedAt: "2026-12-05T08:00:00.000Z" });
  await assert.rejects(async () => appendPlantCaseCorrection(history, await bundle({ review: { disposition: "open" } }, "case-b"), {
    recordedAt: "2026-12-05T09:00:00.000Z", actorRole: "controls engineer", reason: "Correct case details.",
  }), /preserve the exact case ID/);
  await assert.rejects(() => appendPlantCaseCorrection(history, initial, {
    recordedAt: "2026-12-05T09:00:00.000Z", actorRole: "controls engineer", reason: "No actual change.",
  }), /changed Plant Case bundle/);
  await assert.rejects(async () => appendPlantCaseCorrection(history, await bundle({ review: { disposition: "closed" } }), {
    recordedAt: "2026-12-05T09:00:00.000Z", actorRole: " ", reason: "Correction has a meaningful reason.",
  }), /timestamp, role, and reason/);
});

test("history verification rejects edits to any embedded prior bundle or its lineage", async () => {
  const initial = await bundle({ review: { disposition: "open" } });
  const history = await createPlantCaseHistory(initial, { recordedAt: "2026-12-05T08:00:00.000Z" });
  const corrected = await bundle({ review: { disposition: "closed" } });
  const next = await appendPlantCaseCorrection(history, corrected, {
    recordedAt: "2026-12-05T09:00:00.000Z",
    actorRole: "controls engineer",
    reason: "Correct the disposition after review.",
  });
  const tampered = structuredClone(next);
  tampered.revisions[0].bundle.record.review.disposition = "closed";
  assert.equal(await verifyPlantCaseHistory(tampered), false);
  const wrongParent = structuredClone(next);
  wrongParent.revisions[1].supersedesBundleSha256 = "f".repeat(64);
  assert.equal(await verifyPlantCaseHistory(wrongParent), false);
});
