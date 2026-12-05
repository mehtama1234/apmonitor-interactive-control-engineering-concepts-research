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

test("auditRegimeDriftCsv accepts common vendor PV and target suffixes", () => {
  const baseline = ["time,loop,PT204.VALUE,PC204.TARGET"];
  const current = ["time,loop,PT204.VALUE,PC204.TARGET"];
  for (let t = 0; t < 48; t++) {
    const wave = Math.sin(t * 0.31);
    baseline.push(`${t},PIC-204,${(70 + wave).toFixed(4)},100`);
    current.push(`${t},PIC-204,${(90 + 0.5 * wave).toFixed(4)},100`);
  }
  const result = auditRegimeDriftCsv(baseline.join("\n"), current.join("\n"), "PIC-204");
  assert.equal(result.comparable, false);
  assert.ok(result.maeCurrent < result.maeBaseline);
  assert.equal(result.sampleCountBaseline, 48);
  assert.equal(result.sampleCountCurrent, 48);
});

test("drift parser rejects a window above the shared diagnosis sample bound", () => {
  const rows = ["time,pv,sp"];
  for (let t = 0; t <= 30_000; t++) rows.push(`${t},${40 + (t % 5)},40`);
  assert.throws(() => auditRegimeDriftCsv(rows.join("\n"), rows.join("\n")), /at most 30000 valid samples/);
});
