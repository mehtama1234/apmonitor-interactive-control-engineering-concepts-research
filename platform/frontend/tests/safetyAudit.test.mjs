import test from "node:test";
import assert from "node:assert/strict";
import {
  auditSafetyShield,
  buildSurgeExampleSeries,
  parseSafetyCsv,
} from "../src/lib/safetyAudit.ts";

test("auditSafetyShield cuts violations and avoids override integrator windup", () => {
  const { pv, sp } = buildSurgeExampleSeries();
  const res = auditSafetyShield(pv, sp, 80.0, 4.0, 0.5);
  assert.ok(res.naiveViolations > 0);
  assert.ok(res.controlOsViolations < res.naiveViolations);
  assert.ok(res.controlOsMaxPv < res.naiveMaxPv);
  assert.ok(res.cbfInterventions > 0);
  assert.ok(res.controlOsPeakIntegrator < res.noResetPeakIntegrator);
  assert.ok(res.uNom.some((u, i) => Math.abs(u - res.uSafe[i]) > 1e-3));
});

test("parseSafetyCsv parses single-loop pv/sp CSV for safety audit", () => {
  const rows = ["time,pv,sp"];
  for (let t = 0; t < 24; t++) {
    rows.push(`${t},${(70 + (t > 8 && t < 18 ? 22 : 0)).toFixed(2)},70.00`);
  }
  const { pv, sp } = parseSafetyCsv(rows.join("\n"));
  assert.equal(pv.length, 24);
  const res = auditSafetyShield(pv, sp, 80.0);
  assert.ok(res.cbfInterventions > 0);
});

test("safety parser and offline kernel enforce the shared diagnosis sample bound", () => {
  const rows = ["time,pv,sp"];
  for (let t = 0; t <= 30_000; t++) rows.push(`${t},${70 + (t % 3)},70`);
  assert.throws(() => parseSafetyCsv(rows.join("\n")), /at most 30000 valid samples/);
  assert.throws(() => auditSafetyShield(Array(30_001).fill(70), Array(30_001).fill(70), 80), /at most 30000 aligned samples/);
});
