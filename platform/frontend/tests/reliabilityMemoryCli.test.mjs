import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createPlantCaseBundle } from "../src/lib/plantCase.ts";
import { createPlantCasebook } from "../src/lib/plantCasebook.ts";

const CLI = path.resolve("tools/query-reliability-memory.mjs");

async function buildSignedBundle({ caseId, tag, status = "Improved", actionSummary = "Serviced valve" }) {
  const hash = "a".repeat(64);
  return createPlantCaseBundle({
    caseId,
    createdAt: "2026-12-07T12:00:00Z",
    sources: [{ id: "baseline", name: `${tag}.csv`, sha256: hash }],
    record: {
      review: {
        id: caseId,
        tag,
        unit: "Unit-1",
        advice: { check: "Inspect measured valve travel" },
        action: { summary: actionSummary, owner: "Maintenance", target: 25, time: 1700000000 },
        checks: [{ outcome: { status } }],
      },
    },
    workspaces: {
      crossLoop: {
        status: "completed",
        recordedAt: "2026-12-07T12:01:00Z",
        execution: "offline-kernel",
        sourceSha256: [hash],
        result: {
          latest: { lpm: "valve_stiction" },
          history: [
            {
              id: `${caseId}-ev1`,
              workspace: "crossLoop",
              status: "completed",
              recordedAt: "2026-12-07T12:01:00Z",
              execution: "offline-kernel",
              evidenceClass: "historical",
              inputEvidenceClass: "historical",
              inputEvidenceClassBasis: "historical export",
              sourceSha256: [hash],
              assumptions: { layer: "A", simulation: "process-characterization" },
              result: { lpm: "valve_stiction" },
            },
          ],
        },
      },
      drift: { status: "not_run" },
      safety: { status: "not_run" },
      economic: { status: "not_run" },
    },
    workspaceEventOrder: [`${caseId}-ev1`],
  });
}

function runCli(args) {
  return spawnSync("node", ["--experimental-strip-types", CLI, ...args], {
    encoding: "utf8",
  });
}

test("Reliability Memory CLI verifies casebook, returns exit 0 on supported query, exit 2 on abstention, and exit 1 on tamper", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rel-mem-cli-"));
  try {
    const b1 = await buildSignedBundle({ caseId: "case-1", tag: "LC-102", status: "Improved" });
    const b2 = await buildSignedBundle({ caseId: "case-2", tag: "LC-102", status: "Improved" });
    const b3 = await buildSignedBundle({
      caseId: "case-3",
      tag: "LC-102",
      status: "Not improved",
      actionSummary: "Retuned PI only",
    });
    const book = await createPlantCasebook(
      [{ bundle: b1 }, { bundle: b2 }, { bundle: b3 }],
      "2026-12-07T12:05:00Z",
    );
    const bookPath = path.join(tmpDir, "casebook.json");
    fs.writeFileSync(bookPath, JSON.stringify(book, null, 2));

    // Supported query -> exit 0, both supporting and counterexample visible
    const okRun = runCli([bookPath, "--tag", "LC-102", "--signature", "lpm:valve_stiction"]);
    assert.equal(okRun.status, 0, okRun.stderr);
    const okJson = JSON.parse(okRun.stdout);
    assert.equal(okJson.denominator.totalIndexed, 3);
    assert.equal(okJson.result.abstain, false);
    assert.equal(okJson.result.supportingCases.length, 2);
    assert.equal(okJson.result.counterexamples.length, 1);

    // Text brief format
    const txtRun = runCli([bookPath, "--tag", "LC-102", "--format", "text"]);
    assert.equal(txtRun.status, 0, txtRun.stderr);
    assert.match(txtRun.stdout, /CONTROL OS — SITE-SCOPED RELIABILITY MEMORY BRIEF/);
    assert.match(txtRun.stdout, /case-3 \[LC-102\]/);

    // Single-bundle low-support query -> exit 2 (abstain)
    const singlePath = path.join(tmpDir, "single.json");
    fs.writeFileSync(singlePath, JSON.stringify(b1, null, 2));
    const abstainRun = runCli([singlePath, "--tag", "LC-102"]);
    assert.equal(abstainRun.status, 2);
    const abstainJson = JSON.parse(abstainRun.stdout);
    assert.equal(abstainJson.result.abstain, true);
    assert.match(abstainJson.result.abstentionReason, /Low sample support/i);

    // Tampered casebook -> fail closed with exit 1
    const tamperedPath = path.join(tmpDir, "tampered.json");
    const tampered = { ...book, handoff: book.handoff + " tampered" };
    fs.writeFileSync(tamperedPath, JSON.stringify(tampered, null, 2));
    const badRun = runCli([tamperedPath, "--tag", "LC-102"]);
    assert.equal(badRun.status, 1);
    assert.match(badRun.stderr, /failed canonical SHA-256 verification/i);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
