import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  appendPlantCaseCorrection,
  createPlantCaseBundle,
  createPlantCaseHistory,
} from "../src/lib/plantCase.ts";
import { parseCsv, summarize } from "../src/lib/historian.ts";
import { verifyHistoryText } from "../tools/verify-plant-case-history.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "tools/verify-plant-case-history.mjs");
const csvText = [
  "timestamp,pv,sp,op",
  "2026-12-05T08:00:00Z,10,10,20",
  "2026-12-05T08:01:00Z,11,10,21",
].join("\n") + "\n";
const timestamp = "2026-12-05T08:02:00.000Z";

async function makeBundle(note, sha256) {
  const mapping = { timestamp: "timestamp", pv: "pv", sp: "sp", request: "op" };
  const window = summarize(parseCsv(csvText), mapping);
  return createPlantCaseBundle({
    caseId: "history-audit-case",
    createdAt: timestamp,
    sources: [{ id: "baseline", name: "baseline.csv", sha256, window: {
      start: new Date(window.start).toISOString(), end: new Date(window.end).toISOString(),
      firstSample: 1, lastSample: 2, sourceSamples: 2,
    } }],
    record: { review: { note, baseline: {
      name: "baseline.csv", sha256, mapping, requestInPercent: false,
      firstSample: 1, lastSample: 2, sourceSampleCount: 2,
      unit: "C", loadUnit: "", window,
    } } },
  });
}

async function makeHistory() {
  const hash = createHash("sha256").update(csvText).digest("hex");
  const origin = await makeBundle("original", hash);
  const corrected = await makeBundle("corrected note", hash);
  const history = await createPlantCaseHistory(origin, {
    recordedAt: "2026-12-05T08:03:00Z", actorRole: "controls engineer", reason: "Initial case record from the reviewed CSV source.",
  });
  return appendPlantCaseCorrection(history, corrected, {
    recordedAt: "2026-12-05T08:04:00Z", actorRole: "shift engineer", reason: "Clarified the note after checking the source file.",
  });
}

async function withTempFiles(run) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "plant-case-history-audit-"));
  try { await run(directory); }
  finally { await rm(directory, { recursive: true, force: true }); }
}

test("audits each revision's source windows across a valid correction chain", async () => {
  await withTempFiles(async (directory) => {
    const source = path.join(directory, "baseline.csv");
    await writeFile(source, csvText);
    const history = await makeHistory();
    const historyText = JSON.stringify(history);
    const sourceMappings = new Map([["1:baseline", source], ["2:baseline", source]]);
    const report = await verifyHistoryText(historyText, sourceMappings);

    assert.equal(report.history.status, "verified");
    assert.equal(report.history.revisionCount, 2);
    assert.deepEqual(report.revisions.map(({ sequence }) => sequence), [1, 2]);
    assert.deepEqual(report.revisions.map(({ audit }) => audit.windowReconstruction.status), ["verified", "verified"]);
    assert.equal(report.revisions[1].supersedesBundleSha256, report.revisions[0].bundleSha256);
    assert.equal(report.status, "verified");
  });
});

test("history verifier CLI accepts revision-scoped evidence mappings", async () => {
  await withTempFiles(async (directory) => {
    const source = path.join(directory, "baseline.csv");
    const historyPath = path.join(directory, "history.json");
    await writeFile(source, csvText);
    await writeFile(historyPath, JSON.stringify(await makeHistory()));
    const run = spawnSync(process.execPath, [
      "--experimental-strip-types", cli, historyPath,
      "--source", `1:baseline=${source}`,
      "--source", `2:baseline=${source}`,
    ], { encoding: "utf8" });

    assert.equal(run.status, 0, run.stderr);
    const report = JSON.parse(run.stdout);
    assert.equal(report.history.status, "verified");
    assert.equal(report.revisions[0].audit.windowReconstruction.status, "verified");
    assert.equal(report.revisions[1].audit.windowReconstruction.status, "verified");
  });
});

test("history verifier reports omitted revision sources as incomplete", async () => {
  const report = await verifyHistoryText(JSON.stringify(await makeHistory()));
  assert.equal(report.status, "incomplete");
  assert.equal(report.revisions[0].audit.windowReconstruction.status, "incomplete");
  assert.equal(report.revisions[1].audit.windowReconstruction.status, "incomplete");
});

test("history verifier rejects a broken chain digest", async () => {
  const history = await makeHistory();
  const edited = { ...history, historySha256: "0".repeat(64) };
  const report = await verifyHistoryText(JSON.stringify(edited));
  assert.equal(report.status, "invalid");
  assert.match(report.error, /history lineage or SHA-256 does not verify/);
});

test("history verifier rejects source mappings outside the recorded revision", async () => {
  const history = await makeHistory();
  await assert.rejects(
    verifyHistoryText(JSON.stringify(history), new Map([["3:baseline", "/tmp/unread.csv"]])),
    /unknown revision 3/,
  );
});
