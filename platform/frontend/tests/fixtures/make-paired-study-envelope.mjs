import { readFile, writeFile } from "node:fs/promises";
import { createBlindedShadowStudyBundle } from "../../src/lib/shadowStudyCase.ts";
import { appendShadowStudySession, createShadowStudyCases, mergeShadowStudyCases, sealShadowStudyAssignmentRoster } from "../../src/lib/shadowStudyCase.ts";

const [bundlePath, outputPath, emptyPath, blindedPath, assistedEmptyPath] = process.argv.slice(2);
const outcome = JSON.parse(await readFile(bundlePath, "utf8"));
const blinded = await createBlindedShadowStudyBundle(outcome);
if (blindedPath) await writeFile(blindedPath, JSON.stringify(blinded, null, 2) + "\n", "utf8");
const roster = await sealShadowStudyAssignmentRoster({
  rosterId: "synthetic-roster", caseId: blinded.caseId, blindedBundleSha256: blinded.bundleSha256,
  assignments: [
    { assignmentRef: "assignment-u", arm: "unaided", reviewerCode: "reviewer-u" },
    { assignmentRef: "assignment-a", arm: "assisted", reviewerCode: "reviewer-a" },
  ],
});
const [unaidedEmpty, assistedEmpty] = await createShadowStudyCases(blinded, roster);
await writeFile(emptyPath, JSON.stringify(unaidedEmpty, null, 2) + "\n", "utf8");
if (assistedEmptyPath) await writeFile(assistedEmptyPath, JSON.stringify(assistedEmpty, null, 2) + "\n", "utf8");
const makeSession = (assignmentRef, arm, reviewerCode, shift, firstCheck, startedAt, submittedAt) => ({
  sessionId: `session-${arm}`, assignmentRef, arm, reviewerCode, reviewerShift: shift, firstCheck,
  startedAt, submittedAt, elapsedSeconds: 30, activeSeconds: 30, adviceVisibleBeforeStart: arm === "assisted",
});
const unaided = await appendShadowStudySession(unaidedEmpty, blinded, makeSession(
  "assignment-u", "unaided", "reviewer-u", "day", 'Verify instrument range, then confirm "response"', "2026-10-01T09:04:00.000Z", "2026-10-01T09:04:30.000Z"));
const assisted = await appendShadowStudySession(assistedEmpty, blinded, makeSession(
  "assignment-a", "assisted", "reviewer-a", "day", "Compare request and travel", "2026-10-01T09:05:00.000Z", "2026-10-01T09:05:30.000Z"));
const merged = await mergeShadowStudyCases(unaided, assisted);
await writeFile(outputPath, JSON.stringify(merged, null, 2) + "\n", "utf8");
