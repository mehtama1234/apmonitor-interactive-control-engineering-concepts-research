import test from "node:test";
import assert from "node:assert/strict";
import {
  createPlantCasebook,
  parsePlantCasebook,
  verifyPlantCasebook,
} from "../src/lib/plantCasebook.ts";
import {
  appendPlantCaseCorrection,
  createPlantCaseBundle,
  createPlantCaseHistory,
} from "../src/lib/plantCase.ts";

async function makeBundle(caseId, disposition = "open") {
  return createPlantCaseBundle({
    caseId, createdAt: "2026-12-01T10:00:00Z", sources: [], record: { review: { disposition } },
  });
}

async function makeHistory(first, latest = first) {
  let history = await createPlantCaseHistory(first, {
    actorRole: "controls engineer", reason: "Initial casebook revision", recordedAt: "2026-12-01T10:00:00Z",
  });
  if (latest !== first) history = await appendPlantCaseCorrection(history, latest, {
    actorRole: "shift engineer", reason: "Recorded follow-up correction", recordedAt: "2026-12-02T10:00:00Z",
  });
  return history;
}

function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  return "{" + Object.keys(value).filter((key) => value[key] !== undefined).sort()
    .map((key) => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
}

async function reseal(book) {
  const { casebookSha256: _old, ...body } = book;
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical(body)));
  return { ...body, casebookSha256: Array.from(new Uint8Array(raw), (byte) => byte.toString(16).padStart(2, "0")).join("") };
}

test("casebook round-trip preserves multiple ordinary cases, histories, and consolidated handoff", async () => {
  const a0 = await makeBundle("case-a", "open");
  const a1 = await makeBundle("case-a", "inconclusive");
  const book = await createPlantCasebook([
    { bundle: a1, history: await makeHistory(a0, a1) },
    { bundle: await makeBundle("case-b") },
  ], "2026-12-03T12:00:00Z");
  assert.equal(await verifyPlantCasebook(book), true);
  assert.match(book.handoff, /Cases included: 2/);
  assert.match(book.handoff, /case-a/);
  assert.match(book.handoff, /case-b/);
  const restored = await parsePlantCasebook(JSON.stringify(book));
  assert.equal(restored.cases.length, 2);
  assert.equal(restored.cases[0].history.revisions.length, 2);
  assert.equal(restored.cases[0].history.revisions.at(-1).bundle.bundleSha256, a1.bundleSha256);
});

test("casebook detects altered bundle, history, and handoff even if the outer digest is recomputed", async () => {
  const bundle = await makeBundle("case-a");
  const book = await createPlantCasebook([{ bundle }]);
  assert.equal(await verifyPlantCasebook({ ...book, handoff: book.handoff + "changed" }), false);
  assert.equal(await verifyPlantCasebook(await reseal({ ...book, handoff: book.handoff + "changed" })), false);
  const changedBundle = { ...bundle, record: { review: { disposition: "closed" } } };
  assert.equal(await verifyPlantCasebook(await reseal({ ...book, cases: [{ bundle: changedBundle }] })), false);
});

test("casebook rejects duplicate IDs, stale history, and sealed study cases", async () => {
  const bundle = await makeBundle("case-a");
  await assert.rejects(createPlantCasebook([{ bundle }, { bundle }]), /contract/);
  const old = await makeBundle("case-a", "open");
  const latest = await makeBundle("case-a", "updated");
  const history = await makeHistory(old, latest);
  await assert.rejects(createPlantCasebook([{ bundle, history }]), /contract/);
  const study = await createPlantCaseBundle({ caseId: "study", createdAt: "2026-12-01T10:00:00Z", sources: [],
    record: { review: { shadow: { frozenAt: "2026-12-01T10:00:00Z" } } } });
  await assert.rejects(createPlantCasebook([{ bundle: study }]), /contract/);
});

test("casebook rejects oversized and unsupported inputs before accepting entries", async () => {
  await assert.rejects(parsePlantCasebook(" ".repeat(64 * 1024 * 1024 + 1)), /under 64 MB/);
  await assert.rejects(parsePlantCasebook(JSON.stringify({ schema: "unknown" })), /do not verify/);
});
