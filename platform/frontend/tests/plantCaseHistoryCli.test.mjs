import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { createPlantCaseBundle, parsePlantCaseHistory } from "../src/lib/plantCase.ts";

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(frontend, "tools/plant-case-history.mjs");

async function writeBundle(filename, disposition) {
  const bundle = await createPlantCaseBundle({
    caseId: "correction-cli-case",
    createdAt: "2026-12-05T08:00:00.000Z",
    sources: [],
    record: { review: { disposition } },
  });
  await writeFile(filename, JSON.stringify(bundle));
  return bundle;
}

function run(args) {
  return spawnSync("node", ["--experimental-strip-types", cli, ...args], {
    cwd: frontend,
    encoding: "utf8",
  });
}

test("CLI creates an immutable full revision chain and never overwrites prior history", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "plant-case-history-"));
  try {
    const firstBundlePath = path.join(directory, "case-v1.json");
    const correctionBundlePath = path.join(directory, "case-corrected.json");
    const firstHistoryPath = path.join(directory, "history-v1.json");
    const correctedHistoryPath = path.join(directory, "history-v2.json");
    await writeBundle(firstBundlePath, "open");
    const created = run(["--bundle", firstBundlePath, "--origin-recorded-at", "2026-12-05T08:00:00.000Z",
      "--output", firstHistoryPath]);
    assert.equal(created.status, 0, created.stderr);
    assert.equal(JSON.parse(created.stdout).revisionCount, 1);

    const previousBytes = await readFile(firstHistoryPath, "utf8");
    const correctedBundle = await writeBundle(correctionBundlePath, "inconclusive");
    const appended = run([
      "--bundle", correctionBundlePath,
      "--history", firstHistoryPath,
      "--actor-role", "controls engineer",
      "--reason", "Correct the disposition after reviewing missing travel evidence.",
      "--recorded-at", "2026-12-05T09:00:00Z",
      "--output", correctedHistoryPath,
    ]);
    assert.equal(appended.status, 0, appended.stderr);
    const history = await parsePlantCaseHistory(await readFile(correctedHistoryPath, "utf8"));
    assert.equal(history.revisions.length, 2);
    assert.equal(history.revisions[0].bundle.record.review.disposition, "open");
    assert.equal(history.revisions[1].bundle.bundleSha256, correctedBundle.bundleSha256);
    assert.deepEqual(history.revisions[1].changedPaths, ["/record/review/disposition"]);

    const overwrite = run([
      "--bundle", correctionBundlePath,
      "--history", firstHistoryPath,
      "--actor-role", "controls engineer",
      "--reason", "Correct the disposition after reviewing missing travel evidence.",
      "--recorded-at", "2026-12-05T09:00:00Z",
      "--output", correctedHistoryPath,
    ]);
    assert.equal(overwrite.status, 1);
    assert.equal(await readFile(firstHistoryPath, "utf8"), previousBytes);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
