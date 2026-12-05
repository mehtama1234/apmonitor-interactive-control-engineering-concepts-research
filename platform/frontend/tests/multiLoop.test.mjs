import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  analyzeUnitCsv,
  crossLoopPayloadFromCsv,
  counterfactualPayloadFromCsv,
  formatUnitHandoffJson,
  formatUnitHandoffText,
  simulateFeedforwardRemediation,
} from "../src/lib/multiLoop.ts";

test("detects upstream disturbance lead, symmetric coupling, and isolated loops in unit CSV", () => {
  const raw = fs.readFileSync(
    new URL("../public/examples/loop-doctor/unit-multi-loop.csv", import.meta.url),
    "utf8",
  );
  const res = analyzeUnitCsv(raw);
  const apiPayload = crossLoopPayloadFromCsv(raw);
  assert.deepEqual(Object.keys(apiPayload.loops), ["FC-202", "FC-301", "LC-102", "PT-101", "TC-201"]);
  assert.equal(apiPayload.loops["PT-101"].pv.length, 120);
  assert.equal(res.loopCount, 5);
  assert.equal(res.alignedSamples, 120);

  const ptToLc = res.links.find((l) => l.source === "PT-101" && l.target === "LC-102");
  assert.ok(ptToLc, "expected PT-101 -> LC-102 link");
  assert.equal(ptToLc.relation, "upstream_source");
  assert.equal(ptToLc.leadSamples, 3);
  assert.match(ptToLc.recommendation, /feedforward or cascade/i);

  const rem = simulateFeedforwardRemediation(raw, "PT-101", "LC-102", ptToLc.leadSamples);
  const remPayload = counterfactualPayloadFromCsv(raw, "PT-101", "LC-102", ptToLc.leadSamples);
  assert.equal(remPayload.upstream_pv.length, rem.sp.length);
  assert.equal(remPayload.downstream_sp.length, 120);
  assert.ok(rem.iaeReductionPct > 50, `expected >50% IAE reduction, got ${rem.iaeReductionPct}`);
  assert.ok(rem.peakControlOs < rem.peakNaive);

  const shielded = simulateFeedforwardRemediation(raw, "PT-101", "LC-102", ptToLc.leadSamples, 50.05);
  assert.ok(shielded.cbfInterventions > 0, "expected active Layer C CBF interventions");
  assert.equal(shielded.safetyHi, 50.05);

  const handoffJson = JSON.parse(
    formatUnitHandoffJson(res, shielded, "unit-multi-loop.csv", "abc123"),
  );
  assert.equal(handoffJson.schema, "control-os.unit-handoff.v1");
  assert.equal(handoffJson.source.sha256, "abc123");
  assert.equal(handoffJson.layerB_and_C_counterfactual.cbfInterventions, shielded.cbfInterventions);
  const handoffTxt = formatUnitHandoffText(res, shielded, "unit-multi-loop.csv", "abc123");
  assert.match(handoffTxt, /CBF interventions:/);
  assert.match(handoffTxt, /plant staff retain authority/i);

  const coupled = res.links.find(
    (l) => l.source === "TC-201" && l.target === "FC-202" && l.relation === "coupling_conflict",
  );
  assert.ok(coupled, "expected TC-201 <-> FC-202 coupling_conflict");

  const fc301 = res.loops.find((l) => l.loop === "FC-301");
  assert.equal(fc301?.role, "isolated");
});

test("zero-lag common-cause cycle abstains from assigning upstream direction", () => {
  const rows = ["time,loop,pv,sp"];
  for (let t = 0; t < 120; t++) {
    const w = Math.sin((2 * Math.PI * t) / 30);
    rows.push(`${t},A1,${(50 + w).toFixed(4)},50`);
    rows.push(`${t},B1,${(80 - 2 * w).toFixed(4)},80`);
  }
  const res = analyzeUnitCsv(rows.join("\n"));
  const ab = res.links.find((l) => l.source === "A1" && l.target === "B1");
  assert.ok(ab);
  assert.equal(ab.relation, "ambiguous_common_cycle");
  assert.equal(ab.leadSamples, 0);
  assert.match(ab.recommendation, /cannot assign upstream direction/i);
});

function loopCsv(loopCount, samples) {
  const rows = ["time,loop,pv,sp"];
  for (let t = 0; t < samples; t++) {
    for (let loop = 0; loop < loopCount; loop++) rows.push(`${t},L${loop},${loop + t % 7},${loop}`);
  }
  return rows.join("\n");
}

test("cross-loop input applies the shared loop and aligned-sample bounds before analysis", () => {
  assert.throws(() => crossLoopPayloadFromCsv(loopCsv(17, 24)), /at most 16 loops/);
  assert.throws(() => crossLoopPayloadFromCsv(loopCsv(2, 30_001)), /at most 30000 aligned samples/);
});

test("cross-loop payload and offline kernel share the bounded compute budget", () => {
  assert.throws(() => crossLoopPayloadFromCsv(loopCsv(5, 30_000), 60), /bounded compute budget/);
  assert.throws(() => analyzeUnitCsv(loopCsv(5, 30_000), 60), /bounded compute budget/);
});

test("counterfactual CSV boundaries match the bounded diagnosis request contract", () => {
  assert.throws(() => counterfactualPayloadFromCsv(loopCsv(2, 30_001), "L0", "L1", 2), /at most 30000 aligned samples/);
  assert.throws(() => simulateFeedforwardRemediation(loopCsv(2, 30_001), "L0", "L1", 2), /at most 30000 aligned samples/);
});
