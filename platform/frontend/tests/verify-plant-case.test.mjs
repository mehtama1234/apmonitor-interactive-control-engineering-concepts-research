import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, truncate, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { canonicalPlantCaseJson, createPlantCaseBundle, createPlantCaseHistory } from "../src/lib/plantCase.ts";
import { parseCsv, selectWindow, summarize } from "../src/lib/historian.ts";
import { verifyPlantCaseText } from "../tools/verify-plant-case.mjs";

const timestamp = "2026-12-04T12:00:00.000Z";
const cliPath = fileURLToPath(new URL("../tools/verify-plant-case.mjs", import.meta.url));
const auditPackagePath = fileURLToPath(new URL("../tools/plant-case-audit-package.py", import.meta.url));
const sourceBytes = Buffer.from("timestamp,pv,sp\n2026-12-04T12:00:00Z,1,1\n", "utf8");
const sourceHash = createHash("sha256").update(sourceBytes).digest("hex");

async function makeBundle({ registeredHash = sourceHash, sourceCount = 1, workspaceHash = sourceHash, review: reviewOverride } = {}) {
  const event = {
    id: "drift-event-1",
    workspace: "drift",
    recordedAt: timestamp,
    status: "completed",
    execution: "offline-kernel",
    evidenceClass: "historical",
    inputEvidenceClass: "historical",
    sourceSha256: [workspaceHash],
    result: { comparable: true },
  };
  const sources = Array.from({ length: sourceCount }, (_, index) => ({
    id: `source-${index + 1}`,
    name: `source-${index + 1}.csv`,
    sha256: registeredHash,
    window: { firstSample: index + 1, lastSample: index + 1, sourceSamples: 3 },
  }));
  return createPlantCaseBundle({
    caseId: "case-verifier-test",
    createdAt: timestamp,
    sources,
    record: { review: reviewOverride ?? {
      id: "case-verifier-test",
      baseline: { sha256: registeredHash },
      checks: [{ evidence: { sha256: registeredHash } }],
      events: [{ sourceSha256: [registeredHash] }],
    } },
    workspaces: {
      drift: {
        status: "completed",
        recordedAt: timestamp,
        execution: "offline-kernel",
        sourceSha256: [workspaceHash],
        result: { history: [event], latest: event.result },
      },
    },
    workspaceEventOrder: [event.id],
  });
}

async function withTempFiles(run) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "plant-case-verifier-"));
  try { await run(directory); }
  finally { await rm(directory, { recursive: true, force: true }); }
}

test("verifies bundle and explicitly supplied evidence bytes", async () => {
  await withTempFiles(async (directory) => {
    const sourcePath = path.join(directory, "evidence.csv");
    await writeFile(sourcePath, sourceBytes);
    const bundle = await makeBundle();
    const report = await verifyPlantCaseText(canonicalPlantCaseJson(bundle), { "source-1": sourcePath });

    assert.equal(report.status, "verified");
    assert.equal(report.bundle.status, "verified");
    assert.deepEqual(report.sources.files.map(({ status }) => status), ["verified"]);
    assert.equal(report.references.status, "verified");
  });
});

test("audit package carries explicitly supplied evidence and re-verifies it offline", async () => {
  await withTempFiles(async (directory) => {
    const sourcePath = path.join(directory, "evidence.csv");
    const bundlePath = path.join(directory, "case.json");
    const packagePath = path.join(directory, "case-audit.zip");
    await writeFile(sourcePath, sourceBytes);
    const bundle = await makeBundle({ review: { id: "case-verifier-test", baseline: { sha256: sourceHash }, checks: [], events: [] } });
    await writeFile(bundlePath, canonicalPlantCaseJson(bundle));

    const packed = spawnSync("python3", [auditPackagePath, "pack", bundlePath,
      "--source", `source-1=${sourcePath}`, "--output", packagePath], { encoding: "utf8" });
    assert.equal(packed.status, 0, packed.stderr || packed.stdout);
    assert.match(packed.stdout, /"sourceCount": 1/);

    const verified = spawnSync("python3", [auditPackagePath, "verify", packagePath], { encoding: "utf8" });
    assert.equal(verified.status, 2, verified.stderr || verified.stdout); // incomplete process metadata stays visible
    const report = JSON.parse(verified.stdout);
    assert.equal(report.verification.sources.files[0].status, "verified");
    assert.equal(report.verification.bundle.status, "verified");

    const tamperedPath = path.join(directory, "tampered-audit.zip");
    const tamper = spawnSync("python3", ["-c", "import sys,zipfile; src,dst=sys.argv[1:]; z=zipfile.ZipFile(src); o=zipfile.ZipFile(dst,'w',zipfile.ZIP_DEFLATED); [(o.writestr(i.filename,(z.read(i.filename)+b'changed') if i.filename.startswith('sources/') else z.read(i.filename))) for i in z.infolist()]; o.close(); z.close()", packagePath, tamperedPath], { encoding: "utf8" });
    assert.equal(tamper.status, 0, tamper.stderr);
    const rejected = spawnSync("python3", [auditPackagePath, "verify", tamperedPath], { encoding: "utf8" });
    assert.equal(rejected.status, 1);
    assert.match(rejected.stderr, /Manifest hash or size mismatch/);
  });
});

test("audit package maps original evidence to each retained history revision", async () => {
  await withTempFiles(async (directory) => {
    const sourcePath = path.join(directory, "evidence.csv");
    const historyPath = path.join(directory, "history.json");
    const packagePath = path.join(directory, "history-audit.zip");
    await writeFile(sourcePath, sourceBytes);
    const bundle = await makeBundle({ review: { id: "case-verifier-test", baseline: { sha256: sourceHash }, checks: [], events: [] } });
    const history = await createPlantCaseHistory(bundle, { recordedAt: timestamp });
    await writeFile(historyPath, canonicalPlantCaseJson(history));

    const packed = spawnSync("python3", [auditPackagePath, "pack", historyPath,
      "--source", `1:source-1=${sourcePath}`, "--output", packagePath], { encoding: "utf8" });
    assert.equal(packed.status, 0, packed.stderr || packed.stdout);

    const verified = spawnSync("python3", [auditPackagePath, "verify", packagePath], { encoding: "utf8" });
    assert.equal(verified.status, 2, verified.stderr || verified.stdout);
    const report = JSON.parse(verified.stdout);
    assert.equal(report.verification.history.revisionCount, 1);
    assert.equal(report.verification.revisions[0].audit.sources.files[0].status, "verified");
  });
});

test("distinguishes unprovided evidence from independently verified sources", async () => {
  const bundle = await makeBundle();
  const report = await verifyPlantCaseText(canonicalPlantCaseJson(bundle));

  assert.equal(report.status, "incomplete");
  assert.equal(report.sources.files[0].status, "not_provided");
  assert.equal(report.sources.verified, 0);
});

test("rejects a supplied source file whose bytes do not match its registered fingerprint", async () => {
  await withTempFiles(async (directory) => {
    const sourcePath = path.join(directory, "wrong-evidence.csv");
    await writeFile(sourcePath, "different historian export\n");
    const bundle = await makeBundle();
    const report = await verifyPlantCaseText(canonicalPlantCaseJson(bundle), { "source-1": sourcePath });

    assert.equal(report.status, "invalid");
    assert.equal(report.sources.files[0].status, "mismatch");
    assert.notEqual(report.sources.files[0].actualSha256, report.sources.files[0].expectedSha256);
  });
});

async function makeReconstructableBundle(csvText, changedSummary = false, registeredHash) {
  const bytes = Buffer.from(csvText, "utf8");
  const hash = registeredHash ?? createHash("sha256").update(bytes).digest("hex");
  const csv = parseCsv(csvText);
  const mapping = { timestamp: "timestamp", pv: "pv", sp: "sp", request: "op" };
  const evidence = (firstSample, lastSample) => ({
    name: "evidence.csv", sha256: hash, mapping, requestInPercent: false,
    firstSample, lastSample, sourceSampleCount: csv.rows.length, unit: "C", loadUnit: "",
    window: summarize(selectWindow(csv, firstSample, lastSample), mapping),
  });
  const baseline = evidence(1, 2);
  const followUp = evidence(3, 4);
  if (changedSummary) followUp.window.count += 1;
  return createPlantCaseBundle({
    caseId: "case-window-reconstruction", createdAt: timestamp,
    sources: [
      { id: "baseline", name: "evidence.csv", sha256: hash,
        window: { start: new Date(baseline.window.start).toISOString(), end: new Date(baseline.window.end).toISOString(),
          firstSample: 1, lastSample: 2, sourceSamples: csv.rows.length } },
      { id: "follow-up-1", name: "evidence.csv", sha256: hash,
        window: { start: new Date(followUp.window.start).toISOString(), end: new Date(followUp.window.end).toISOString(),
          firstSample: 3, lastSample: 4, sourceSamples: csv.rows.length } },
    ],
    record: { review: { baseline, checks: [{ evidence: followUp, outcome: { status: "Inconclusive" } }] } },
  });
}

const reconstructableCsv = [
  "timestamp,pv,sp,op",
  "2026-12-04T12:00:00Z,10,10,20",
  "2026-12-04T12:01:00Z,11,10,21",
  "2026-12-04T12:02:00Z,12,10,22",
  "2026-12-04T12:03:00Z,13,10,23",
].join("\n") + "\n";

test("reconstructs baseline and follow-up summaries from verified source rows", async () => {
  await withTempFiles(async (directory) => {
    const sourcePath = path.join(directory, "evidence.csv");
    await writeFile(sourcePath, reconstructableCsv);
    const bundle = await makeReconstructableBundle(reconstructableCsv);
    const report = await verifyPlantCaseText(canonicalPlantCaseJson(bundle), {
      baseline: sourcePath, "follow-up-1": sourcePath,
    });

    assert.equal(report.status, "verified");
    assert.equal(report.windowReconstruction.status, "verified");
    assert.deepEqual(report.windowReconstruction.checks.map(({ status }) => status), ["verified", "verified"]);
  });
});

test("rejects a rehashed bundle whose review summary differs from its source window", async () => {
  await withTempFiles(async (directory) => {
    const sourcePath = path.join(directory, "evidence.csv");
    await writeFile(sourcePath, reconstructableCsv);
    const bundle = await makeReconstructableBundle(reconstructableCsv, true);
    const report = await verifyPlantCaseText(canonicalPlantCaseJson(bundle), {
      baseline: sourcePath, "follow-up-1": sourcePath,
    });

    assert.equal(report.status, "invalid");
    assert.equal(report.windowReconstruction.status, "invalid");
    assert.equal(report.windowReconstruction.checks[1].status, "mismatch");
    assert.match(report.windowReconstruction.checks[1].reason, /Recomputed window statistics differ/);
  });
});

test("CLI fails when source bytes match but a recorded window does not", async () => {
  await withTempFiles(async (directory) => {
    const sourcePath = path.join(directory, "evidence.csv");
    const bundlePath = path.join(directory, "case.json");
    await writeFile(sourcePath, reconstructableCsv);
    await writeFile(bundlePath, canonicalPlantCaseJson(await makeReconstructableBundle(reconstructableCsv, true)));
    const run = spawnSync(process.execPath, [
      "--experimental-strip-types", cliPath, bundlePath,
      "--source", `baseline=${sourcePath}`, "--source", `follow-up-1=${sourcePath}`,
    ], { encoding: "utf8" });

    assert.equal(run.status, 1, run.stderr);
    const report = JSON.parse(run.stdout);
    assert.equal(report.sources.status, "verified");
    assert.equal(report.windowReconstruction.status, "invalid");
    assert.equal(report.status, "invalid");
  });
});

test("keeps source-window reconstruction within the 32 MB CSV limit", async () => {
  await withTempFiles(async (directory) => {
    const sourcePath = path.join(directory, "oversized-evidence.csv");
    await writeFile(sourcePath, reconstructableCsv);
    await truncate(sourcePath, 32 * 1024 * 1024 + 1);
    const bytes = await readFile(sourcePath);
    const hash = createHash("sha256").update(bytes).digest("hex");
    const bundle = await makeReconstructableBundle(reconstructableCsv, false, hash);
    const report = await verifyPlantCaseText(canonicalPlantCaseJson(bundle), {
      baseline: sourcePath, "follow-up-1": sourcePath,
    });

    assert.equal(report.sources.status, "verified");
    assert.equal(report.windowReconstruction.status, "incomplete");
    assert.match(report.windowReconstruction.checks[0].reason, /32 MB local CSV verification limit/);
  });
});

test("rejects edited bundle contents through the existing canonical verifier", async () => {
  const bundle = await makeBundle();
  const edited = JSON.parse(canonicalPlantCaseJson(bundle));
  edited.record.review.baseline.sha256 = "f".repeat(64);

  await assert.rejects(
    verifyPlantCaseText(JSON.stringify(edited)),
    /SHA-256 does not verify/,
  );
});

test("reports workspace evidence references absent from the source register", async () => {
  const bundle = await makeBundle({ workspaceHash: "e".repeat(64) });
  const report = await verifyPlantCaseText(canonicalPlantCaseJson(bundle));

  assert.equal(report.status, "incomplete");
  assert.equal(report.references.status, "incomplete");
  assert.equal(report.references.unregistered.length, 1);
  assert.equal(report.references.unregistered[0].owner, "workspaces.drift.history[0]");
});

test("flags workspace references to the same source bytes with conflicting source windows", async () => {
  const bundle = await makeBundle({ sourceCount: 2 });
  const report = await verifyPlantCaseText(canonicalPlantCaseJson(bundle));

  assert.equal(report.status, "incomplete");
  assert.equal(report.references.ambiguousSourceWindows.length, 1);
  assert.deepEqual(
    report.references.ambiguousSourceWindows[0].sources.map(({ id }) => id),
    ["source-1", "source-2"],
  );
});

test("rejects source mappings for IDs outside the verified bundle", async () => {
  const bundle = await makeBundle();
  await assert.rejects(
    verifyPlantCaseText(canonicalPlantCaseJson(bundle), { "unknown-source": "/tmp/not-read" }),
    /unknown source ID/,
  );
});

test("CLI emits stable JSON and zero when the supplied source verifies", async () => {
  await withTempFiles(async (directory) => {
    const sourcePath = path.join(directory, "evidence.csv");
    const bundlePath = path.join(directory, "case.json");
    await writeFile(sourcePath, sourceBytes);
    await writeFile(bundlePath, canonicalPlantCaseJson(await makeBundle({ review: completeShadowReview() })));
    const run = () => spawnSync(process.execPath, [
      "--experimental-strip-types", cliPath, bundlePath, "--source", `source-1=${sourcePath}`,
    ], { encoding: "utf8" });

    const first = run();
    const second = run();
    assert.equal(first.status, 0, first.stderr);
    assert.equal(second.status, 0, second.stderr);
    assert.equal(first.stdout, second.stdout);
    assert.equal(JSON.parse(first.stdout).status, "verified");
  });
});

test("CLI uses exit 2 for a valid bundle whose original evidence was not supplied", async () => {
  await withTempFiles(async (directory) => {
    const bundlePath = path.join(directory, "case.json");
    await writeFile(bundlePath, canonicalPlantCaseJson(await makeBundle({ review: completeShadowReview() })));
    const run = spawnSync(process.execPath, ["--experimental-strip-types", cliPath, bundlePath], { encoding: "utf8" });

    assert.equal(run.status, 2, run.stderr);
    assert.equal(JSON.parse(run.stdout).sources.files[0].status, "not_provided");
  });
});

test("CLI uses exit 1 and structured JSON for a mismatched original source", async () => {
  await withTempFiles(async (directory) => {
    const sourcePath = path.join(directory, "wrong.csv");
    const bundlePath = path.join(directory, "case.json");
    await writeFile(sourcePath, "wrong source bytes\n");
    await writeFile(bundlePath, canonicalPlantCaseJson(await makeBundle()));
    const run = spawnSync(process.execPath, [
      "--experimental-strip-types", cliPath, bundlePath, "--source", `source-1=${sourcePath}`,
    ], { encoding: "utf8" });

    assert.equal(run.status, 1, run.stderr);
    const report = JSON.parse(run.stdout);
    assert.equal(report.status, "invalid");
    assert.equal(report.sources.files[0].status, "mismatch");
  });
});

test("CLI uses exit 2 when the bundle and source verify but legacy process timing is incomplete", async () => {
  await withTempFiles(async (directory) => {
    const sourcePath = path.join(directory, "evidence.csv");
    const bundlePath = path.join(directory, "case.json");
    const legacyReview = completeShadowReview();
    delete legacyReview.shadow.independent.startedAt;
    delete legacyReview.shadow.independent.elapsedSeconds;
    legacyReview.action = undefined;
    legacyReview.checks = [];
    legacyReview.events = undefined;
    await writeFile(sourcePath, sourceBytes);
    await writeFile(bundlePath, canonicalPlantCaseJson(await makeBundle({ review: legacyReview })));
    const run = spawnSync(process.execPath, [
      "--experimental-strip-types", cliPath, bundlePath, "--source", `source-1=${sourcePath}`,
    ], { encoding: "utf8" });

    assert.equal(run.status, 2, run.stderr);
    const report = JSON.parse(run.stdout);
    assert.equal(report.status, "verified");
    assert.equal(report.processAudit.status, "incomplete");
  });
});

test("CLI uses exit 1 when bundle integrity passes but process chronology is inconsistent", async () => {
  await withTempFiles(async (directory) => {
    const sourcePath = path.join(directory, "evidence.csv");
    const bundlePath = path.join(directory, "case.json");
    const review = completeShadowReview();
    review.shadow.independent.recordedAt = "2026-12-04T11:58:00.000Z";
    await writeFile(sourcePath, sourceBytes);
    await writeFile(bundlePath, canonicalPlantCaseJson(await makeBundle({ review })));
    const run = spawnSync(process.execPath, [
      "--experimental-strip-types", cliPath, bundlePath, "--source", `source-1=${sourcePath}`,
    ], { encoding: "utf8" });

    assert.equal(run.status, 1, run.stderr);
    const report = JSON.parse(run.stdout);
    assert.equal(report.status, "verified");
    assert.equal(report.processAudit.status, "inconsistent");
  });
});

test("CLI rejects a Plant Case file larger than the local import limit before parsing", async () => {
  await withTempFiles(async (directory) => {
    const bundlePath = path.join(directory, "oversized-case.json");
    await writeFile(bundlePath, "");
    await truncate(bundlePath, 32 * 1024 * 1024 + 1);
    const run = spawnSync(process.execPath, ["--experimental-strip-types", cliPath, bundlePath], { encoding: "utf8" });

    assert.equal(run.status, 1, run.stderr);
    const report = JSON.parse(run.stdout);
    assert.equal(report.status, "invalid");
    assert.match(report.error, /under 32 MB/);
  });
});

function completeShadowReview({ actionTime = "2026-12-04T12:03:00.000Z" } = {}) {
  const time = (value) => Date.parse(value);
  return {
    id: "case-verifier-test",
    shadow: {
      frozenAt: "2026-12-04T12:00:00.000Z",
      independent: {
        reviewer: "Engineer A",
        reviewerShift: "night",
        firstCheck: "Check upstream pressure first.",
        startedAt: "2026-12-04T12:01:00.000Z",
        recordedAt: "2026-12-04T12:02:00.000Z",
        elapsedSeconds: 60,
        activeSeconds: 42,
      },
    },
    baseline: { sha256: sourceHash },
    advice: {},
    action: { owner: "Shift engineer", time: time(actionTime), taken: "Inspect the actuator", target: 20 },
    checks: [{ evidence: { sha256: sourceHash }, outcome: { status: "Inconclusive" } }],
    events: [
      { id: "baseline-event", kind: "baseline_imported", recordedAt: "2026-12-04T12:00:00.000Z", sourceSha256: [sourceHash] },
      { id: "independent-event", kind: "independent_check", recordedAt: "2026-12-04T12:02:00.001Z", detail: "Check upstream pressure first.", sourceSha256: [sourceHash] },
      { id: "action-event", kind: "action_recorded", recordedAt: "2026-12-04T12:04:00.000Z", sourceSha256: [sourceHash] },
      { id: "follow-up-event", kind: "followup_recorded", recordedAt: "2026-12-04T12:05:00.000Z", sourceSha256: [sourceHash] },
    ],
  };
}

test("process audit verifies an internally ordered shadow review and recorded follow-up", async () => {
  const bundle = await makeBundle({ review: completeShadowReview() });
  const report = await verifyPlantCaseText(canonicalPlantCaseJson(bundle));

  assert.equal(report.processAudit.status, "consistent");
  assert.equal(report.processAudit.reviewMode, "shadow");
  assert.equal(report.processAudit.followUp, "recorded");
  assert.equal(report.processAudit.recordedChecks, 1);
  assert.deepEqual(report.processAudit.findings, []);
});

test("process audit flags impossible shadow timing and preserves independent findings", async () => {
  const review = completeShadowReview();
  review.shadow.independent.startedAt = "2026-12-04T11:59:00.000Z";
  review.shadow.independent.recordedAt = "2026-12-04T11:58:00.000Z";
  review.shadow.independent.elapsedSeconds = 20;
  review.shadow.independent.activeSeconds = 30;
  review.events[1].recordedAt = "2026-12-04T11:58:00.001Z";
  const report = await verifyPlantCaseText(canonicalPlantCaseJson(await makeBundle({ review })));
  const codes = new Set(report.processAudit.findings.map(({ code }) => code));

  assert.equal(report.bundle.status, "verified");
  assert.equal(report.processAudit.status, "inconsistent");
  assert.ok(codes.has("independent_review_started_before_freeze"));
  assert.ok(codes.has("independent_check_recorded_before_start"));
  assert.ok(codes.has("active_review_exceeds_elapsed_time"));
  assert.ok(codes.has("review_events_out_of_order"));
});

test("process audit labels historical actions and does not reject them as prospective evidence", async () => {
  const review = completeShadowReview({ actionTime: "2026-12-04T11:30:00.000Z" });
  const report = await verifyPlantCaseText(canonicalPlantCaseJson(await makeBundle({ review })));
  const finding = report.processAudit.findings.find(({ code }) => code === "action_precedes_independent_review");

  assert.equal(report.processAudit.status, "consistent");
  assert.equal(finding.severity, "info");
  assert.match(finding.detail, /historical replay/);
});

test("process audit reports a follow-up record without an outcome classification", async () => {
  const review = completeShadowReview();
  review.checks[0].outcome = {};
  const report = await verifyPlantCaseText(canonicalPlantCaseJson(await makeBundle({ review })));

  assert.equal(report.processAudit.status, "incomplete");
  assert.equal(report.processAudit.followUp, "recorded");
  assert.ok(report.processAudit.findings.some(({ code }) => code === "follow_up_outcome_missing"));
});

test("process audit separates legacy timing gaps and outstanding action or follow-up", async () => {
  const review = completeShadowReview();
  delete review.shadow.independent.startedAt;
  delete review.shadow.independent.elapsedSeconds;
  review.action = undefined;
  review.checks = [];
  review.events = undefined;
  const report = await verifyPlantCaseText(canonicalPlantCaseJson(await makeBundle({ review })));
  const codes = new Set(report.processAudit.findings.map(({ code }) => code));

  assert.equal(report.processAudit.status, "incomplete");
  assert.equal(report.processAudit.followUp, "awaiting_action");
  assert.ok(codes.has("independent_start_time_missing_or_invalid"));
  assert.ok(codes.has("elapsed_review_time_missing_or_invalid"));
  assert.ok(codes.has("review_timeline_not_recorded"));
});
