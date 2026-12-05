import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPlantCaseBundle } from "../src/lib/plantCase.ts";
import {
  appendShadowStudySession,
  createBlindedShadowStudyBundle,
  createShadowStudyCase,
  createShadowStudyCases,
  mergeShadowStudyCases,
  sealShadowStudyAssignmentRoster,
  shadowStudyCaseSchema,
  verifyShadowStudyCase,
} from "../src/lib/shadowStudyCase.ts";

const hash = "a".repeat(64);

test("published paired-study schema matches the reviewer envelope contract", () => {
  const schema = JSON.parse(readFileSync(new URL("../../schemas/shadow-review-study-case-v2.schema.json", import.meta.url), "utf8"));
  assert.equal(schema.properties.schema.const, shadowStudyCaseSchema);
  assert.deepEqual(schema.properties.assignmentCapsules.items, { $ref: "#/$defs/assignmentCapsule" });
  assert.deepEqual(schema.properties.sessions.items, { $ref: "#/$defs/session" });
  assert.equal(schema.$defs.assignment.properties.commitmentNonce.pattern, "^[a-fA-F0-9]{32}$");
  assert.deepEqual(schema.$defs.session.required, [
    "sessionId", "assignmentRef", "arm", "reviewerCode", "reviewerShift", "firstCheck", "startedAt",
    "submittedAt", "elapsedSeconds", "activeSeconds", "adviceVisibleBeforeStart", "basisSha256",
  ]);
});

async function blindedBundle(caseId = "case-study-1") {
  return createPlantCaseBundle({
    caseId,
    createdAt: "2026-12-05T11:00:00.000Z",
    sources: [{ id: "baseline", name: "baseline.csv", sha256: hash }],
    record: { review: {
      id: caseId,
      baseline: { sha256: hash, window: { loop: "loop-1" } },
      advice: { action: "Compare request and travel", hypotheses: [] },
      checks: [],
    } },
  });
}

async function roster(bundle) {
  return sealShadowStudyAssignmentRoster({
    rosterId: "roster-2026-12",
    caseId: bundle.caseId,
    blindedBundleSha256: bundle.bundleSha256,
    assignments: [
      { assignmentRef: "roster-unaided", arm: "unaided", reviewerCode: "reviewer-a" },
      { assignmentRef: "roster-assisted", arm: "assisted", reviewerCode: "reviewer-b" },
    ],
  });
}

function session(arm, reviewer, start, end) {
  const elapsedSeconds = (Date.parse(end) - Date.parse(start)) / 1000;
  return {
    sessionId: `session-${arm}`,
    assignmentRef: `roster-${arm}`,
    arm,
    reviewerCode: reviewer,
    reviewerShift: "day",
    firstCheck: `Review ${arm} evidence.`,
    startedAt: start,
    submittedAt: end,
    elapsedSeconds,
    activeSeconds: elapsedSeconds - 2,
    adviceVisibleBeforeStart: arm === "assisted",
  };
}

test("paired study envelopes merge isolated sessions against the same blinded Plant Case", async () => {
  const bundle = await blindedBundle();
  const assignmentRoster = await roster(bundle);
  const [unaidedEmpty, assistedEmpty] = await createShadowStudyCases(bundle, assignmentRoster);
  assert.equal(unaidedEmpty.assignmentCapsules.length, 1);
  assert.doesNotMatch(JSON.stringify(unaidedEmpty), /reviewer-b|roster-assisted/);
  const unaided = await appendShadowStudySession(
    unaidedEmpty, bundle,
    session("unaided", "reviewer-a", "2026-12-05T12:00:00.000Z", "2026-12-05T12:00:30.000Z"),
  );
  const assisted = await appendShadowStudySession(
    assistedEmpty, bundle,
    session("assisted", "reviewer-b", "2026-12-05T12:02:00.000Z", "2026-12-05T12:02:30.000Z"),
  );
  assert.equal(unaided.status, "incomplete");
  assert.equal(assisted.status, "incomplete");
  const paired = await mergeShadowStudyCases(unaided, assisted);
  assert.equal(paired.status, "ready_for_adjudication");
  assert.deepEqual(paired.sessions.map(({ arm }) => arm).sort(), ["assisted", "unaided"]);
  assert.notEqual(paired.sessions[0].basisSha256, paired.sessions[1].basisSha256);
  assert.equal(await verifyShadowStudyCase(paired), true);
});

test("paired study sessions reject altered arm visibility, duplicate reviewers, and another case digest", async () => {
  const bundle = await blindedBundle();
  const assignmentRoster = await roster(bundle);
  const envelope = await createShadowStudyCase(bundle, assignmentRoster, "roster-unaided");
  await assert.rejects(
    appendShadowStudySession(envelope, bundle, {
      ...session("assisted", "reviewer-a", "2026-12-05T12:00:00.000Z", "2026-12-05T12:00:30.000Z"),
      adviceVisibleBeforeStart: false,
    }), /arm, timer, or advice visibility/,
  );
  const unaided = await appendShadowStudySession(
    envelope, bundle,
    session("unaided", "reviewer-a", "2026-12-05T12:00:00.000Z", "2026-12-05T12:00:30.000Z"),
  );
  await assert.rejects(
    appendShadowStudySession(envelope, bundle,
      session("assisted", "reviewer-a", "2026-12-05T12:02:00.000Z", "2026-12-05T12:02:30.000Z")),
    /does not match its frozen assignment capsule/,
  );
  await assert.rejects(createShadowStudyCase(await blindedBundle("other-case"), assignmentRoster, "roster-unaided"),
    /verified assignment roster matching/);
  await assert.rejects(
    appendShadowStudySession(envelope, await blindedBundle("other-case"),
      session("assisted", "reviewer-b", "2026-12-05T12:02:00.000Z", "2026-12-05T12:02:30.000Z")),
    /does not match this study envelope/,
  );
  assert.equal(await verifyShadowStudyCase({ ...unaided, sessions: [{ ...unaided.sessions[0], arm: "assisted" }] }), false);
});

test("reviewer-facing study envelope rejects action and outcome data", async () => {
  const base = await blindedBundle();
  const exposed = await createPlantCaseBundle({
    caseId: base.caseId,
    createdAt: base.createdAt,
    sources: base.sources,
    record: { review: {
      id: base.caseId, baseline: { sha256: hash, window: { loop: "loop-1" } },
      advice: { action: "Compare request and travel", hypotheses: [] }, checks: [],
      action: { taken: "retune", owner: "engineer", time: Date.parse("2026-12-05T13:00:00Z") },
    } },
  });
  await assert.rejects(createShadowStudyCase(exposed, await roster(exposed), "roster-unaided"), /no prior review, action, or outcome/);
});

test("blinded case creation strips action, follow-up and shadow records from the reviewer copy", async () => {
  const outcomeBundle = await createPlantCaseBundle({
    caseId: "case-study-1",
    createdAt: "2026-12-05T11:00:00.000Z",
    sources: [
      { id: "baseline", name: "baseline.csv", sha256: hash },
      { id: "follow-up-1", name: "follow-up.csv", sha256: "c".repeat(64) },
    ],
    record: { loop: "loop-1", review: {
      id: "case-study-1",
      baseline: { sha256: hash, window: { loop: "loop-1" } },
      advice: { action: "Compare request and travel", hypotheses: [] },
      checks: [], findings: [{ observation: "travel differs" }],
      action: { taken: "retune", owner: "engineer", time: Date.parse("2026-12-05T13:00:00Z") },
      shadow: { frozenAt: "2026-12-05T11:00:00Z", independent: { firstCheck: "prior answer" } },
      events: [{ kind: "action_recorded", detail: "sensitive outcome" }],
    } },
  });
  const blinded = await createBlindedShadowStudyBundle(outcomeBundle);
  assert.equal(blinded.sources.length, 1);
  assert.equal(blinded.sources[0].id, "baseline");
  assert.deepEqual(Object.keys(blinded.record.review).sort(), ["advice", "baseline", "checks", "id"]);
  assert.deepEqual(blinded.record.review.checks, []);
  assert.equal(blinded.workspaces.drift.status, "not_run");
  assert.doesNotMatch(JSON.stringify(blinded), /sensitive outcome|prior answer|follow-up.csv|retune/);
  await assert.rejects(createShadowStudyCase(outcomeBundle, await roster(outcomeBundle), "roster-unaided"), /no prior review, action, or outcome/);
});

test("offline CLI verifies the case and complete paired envelope", async () => {
  const bundle = await blindedBundle();
  const assignmentRoster = await roster(bundle);
  const directory = mkdtempSync(join(tmpdir(), "shadow-study-"));
  try {
    const bundlePath = join(directory, "blinded-case.json");
    const blindedPath = join(directory, "blinded-export.json");
    const rosterInputPath = join(directory, "roster-input.json");
    const rosterPath = join(directory, "roster.json");
    const envelopePath = join(directory, "study-case.json");
    writeFileSync(bundlePath, JSON.stringify(bundle));
    const blindedOutput = JSON.parse(execFileSync("node", ["--experimental-strip-types", "tools/shadow-study-case.mjs",
      "blind", bundlePath], { encoding: "utf8" }));
    assert.equal(blindedOutput.bundleSha256, bundle.bundleSha256);
    writeFileSync(blindedPath, JSON.stringify(blindedOutput));
    const rosterInput = {
      rosterId: assignmentRoster.rosterId, caseId: assignmentRoster.caseId,
      blindedBundleSha256: assignmentRoster.blindedBundleSha256,
      assignments: assignmentRoster.assignments.map(({ assignmentRef, arm, reviewerCode }) => ({ assignmentRef, arm, reviewerCode })),
    };
    writeFileSync(rosterInputPath, JSON.stringify(rosterInput));
    const sealedRoster = JSON.parse(execFileSync("node", ["--experimental-strip-types", "tools/shadow-study-case.mjs",
      "roster", rosterInputPath], { encoding: "utf8" }));
    assert.equal(sealedRoster.schema, "control-os.shadow-review-assignment.v2");
    assert(sealedRoster.assignments.every((assignment) => /^[a-f\d]{32}$/i.test(assignment.commitmentNonce)));
    writeFileSync(rosterPath, JSON.stringify(sealedRoster));
    const issuedDirectory = join(directory, "issued-reviewer-files");
    const issued = JSON.parse(execFileSync("node", ["--experimental-strip-types", "tools/shadow-study-case.mjs",
      "issue", blindedPath, rosterPath, issuedDirectory], { encoding: "utf8" }));
    assert.equal(issued.status, "issued");
    assert.equal(issued.reviewerEnvelopeCount, 2);
    assert.throws(() => execFileSync("node", ["--experimental-strip-types", "tools/shadow-study-case.mjs",
      "issue", blindedPath, rosterPath, issuedDirectory], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
    const issuedEnvelopes = issued.files.map((path) => JSON.parse(readFileSync(path, "utf8")));
    const createdUnaided = issuedEnvelopes.find((envelope) => envelope.assignmentCapsules[0].assignment.arm === "unaided");
    const createdAssisted = issuedEnvelopes.find((envelope) => envelope.assignmentCapsules[0].assignment.arm === "assisted");
    assert(createdUnaided && createdAssisted);
    const unaidedCreatedPath = issued.files[issuedEnvelopes.indexOf(createdUnaided)];
    const assistedCreatedPath = issued.files[issuedEnvelopes.indexOf(createdAssisted)];
    assert.equal(createdUnaided.status, "awaiting_review");
    assert.equal(createdUnaided.assignmentRosterSha256, sealedRoster.rosterSha256);
    assert.doesNotMatch(JSON.stringify(createdUnaided), /reviewer-b|roster-assisted/);
    const unaidedSessionPath = join(directory, "unaided-session.json");
    const assistedSessionPath = join(directory, "assisted-session.json");
    writeFileSync(unaidedSessionPath, JSON.stringify(session("unaided", "reviewer-a",
      "2026-12-05T12:00:00.000Z", "2026-12-05T12:00:30.000Z")));
    writeFileSync(assistedSessionPath, JSON.stringify(session("assisted", "reviewer-b",
      "2026-12-05T12:02:00.000Z", "2026-12-05T12:02:30.000Z")));
    const leftPath = join(directory, "unaided-envelope.json");
    const rightPath = join(directory, "assisted-envelope.json");
    writeFileSync(unaidedCreatedPath, JSON.stringify(createdUnaided));
    writeFileSync(assistedCreatedPath, JSON.stringify(createdAssisted));
    const unaided = JSON.parse(execFileSync("node", ["--experimental-strip-types", "tools/shadow-study-case.mjs",
      "append", unaidedCreatedPath, blindedPath, unaidedSessionPath], { encoding: "utf8" }));
    const assisted = JSON.parse(execFileSync("node", ["--experimental-strip-types", "tools/shadow-study-case.mjs",
      "append", assistedCreatedPath, blindedPath, assistedSessionPath], { encoding: "utf8" }));
    writeFileSync(leftPath, JSON.stringify(unaided));
    writeFileSync(rightPath, JSON.stringify(assisted));
    const envelope = execFileSync("node", ["--experimental-strip-types", "tools/shadow-study-case.mjs",
      "merge", leftPath, rightPath], { encoding: "utf8" });
    writeFileSync(envelopePath, envelope);
    const output = execFileSync("node", ["--experimental-strip-types", "tools/shadow-study-case.mjs",
      "verify", envelopePath, blindedPath], { encoding: "utf8" });
    assert.deepEqual(JSON.parse(output), {
      status: "verified", caseId: bundle.caseId, sessionCount: 2, pairReady: true,
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
