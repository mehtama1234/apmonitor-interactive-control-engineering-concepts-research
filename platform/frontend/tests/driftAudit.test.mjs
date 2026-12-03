import test from "node:test";
import assert from "node:assert/strict";
import {
  auditRegimeDriftCsv,
  buildShiftedRegimeExample,
} from "../src/lib/driftAudit.ts";

test("auditRegimeDriftCsv gates regime drift and clears comparable windows", () => {
  const { baselineCsv, currentCsv } = buildShiftedRegimeExample();
  const drifted = auditRegimeDriftCsv(baselineCsv, currentCsv);
  assert.ok(drifted.mahalanobisDistance >= 3.0);
  assert.equal(drifted.regimeStatus, "regime_drift_hold_adaptation");
  assert.equal(drifted.comparable, false);
  assert.match(drifted.vmGate, /HOLD/);

  const comparable = auditRegimeDriftCsv(baselineCsv, baselineCsv);
  assert.equal(comparable.regimeStatus, "healthy_comparable");
  assert.equal(comparable.comparable, true);
  assert.ok(comparable.mahalanobisDistance < 3.0);
});

test("auditRegimeDriftCsv flags flat current window as low_excitation_unidentifiable", () => {
  const { baselineCsv } = buildShiftedRegimeExample();
  const flatRows = ["time,pv,sp"];
  for (let t = 0; t < 24; t++) {
    flatRows.push(`${t},50.0,50.0`);
  }
  const flat = auditRegimeDriftCsv(baselineCsv, flatRows.join("\n"));
  assert.equal(flat.regimeStatus, "low_excitation_unidentifiable");
  assert.equal(flat.comparable, false);
  assert.match(flat.vmGate, /sample_support/);
});
