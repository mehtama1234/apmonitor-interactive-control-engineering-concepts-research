import test from "node:test";
import assert from "node:assert/strict";
import {
  diagnoseLpm,
  parseCharacterizationInput,
  screenExcitation,
} from "../src/lib/processCharacterization.ts";
import {
  assertExcitationResponse,
  assertLpmResponse,
} from "../src/lib/diagnosisResponse.ts";
import { diagnoseWithFallback } from "../src/lib/api.ts";

test("diagnoseLpm covers all six classifications and rejects invalid inputs", () => {
  const baseU = Array.from({ length: 24 }, (_, i) => 40 + 5 * Math.sin(i * 0.3));
  const smoothY = Array.from({ length: 24 }, (_, i) => 50 + 2 * Math.sin(i * 0.25));

  assert.equal(diagnoseLpm({ u: baseU, y: smoothY, manual: true }), "manual_mode");

  const satU = Array.from({ length: 24 }, (_, i) => (i < 12 ? 100 : 50));
  assert.equal(diagnoseLpm({ u: satU, y: smoothY, uMin: 0, uMax: 100 }), "saturated");

  const stickY = Array.from({ length: 24 }, (_, i) => (i < 16 ? 50 : 55));
  assert.equal(diagnoseLpm({ u: baseU, y: stickY }), "valve_stiction");

  const dist = Array.from({ length: 24 }, (_, i) => Math.sin(i * 0.4));
  const coupledY = dist.map((d) => 50 + 4 * d);
  assert.equal(diagnoseLpm({ u: baseU, y: coupledY, disturbance: dist }), "disturbance_coupled");

  const oscY = Array.from({ length: 24 }, (_, i) => 50 + (i % 2 === 0 ? 3 : -3));
  assert.equal(diagnoseLpm({ u: baseU, y: oscY }), "oscillating_tuning");

  const healthyY = Array.from({ length: 24 }, (_, i) => 50 + 0.2 * i);
  assert.equal(diagnoseLpm({ u: baseU, y: healthyY }), "healthy");

  assert.throws(() => diagnoseLpm({ u: [1, 2, 3], y: [1, 2, 3] }));
  assert.throws(() => diagnoseLpm({ u: baseU, y: smoothY, uMin: 100, uMax: 50 }));
});

test("screenExcitation distinguishes persistent excitation from closed-loop confounding", () => {
  const uExc = Array.from(
    { length: 32 },
    (_, i) => 40 + Math.sin(i * 0.63) * 8 + (i % 7 === 0 ? 4 : 0),
  );
  const yExc = Array.from({ length: 32 }, (_, i) => 55 + Math.sin((i - 2) * 0.63) * 5);
  const supported = screenExcitation(uExc, yExc);
  assert.equal(supported.sampleSupport, true);
  assert.equal(supported.rank, 3);
  assert.equal(supported.classification, "persistently_exciting");

  // Perfectly collinear feedback signal -> |r| >= 0.995 -> confounded
  const yCollinear = uExc.map((v) => 10 + 2 * v);
  const confounded = screenExcitation(uExc, yCollinear);
  assert.equal(confounded.sampleSupport, false);
  assert.equal(confounded.classification, "possible_closed_loop_confounding");

  // Constant input -> rank 0 -> confounded
  const flat = screenExcitation(Array(16).fill(50), Array(16).fill(60));
  assert.equal(flat.sampleSupport, false);
  assert.equal(flat.rank, 0);
  assert.equal(flat.correlation, 0);
});

test("parseCharacterizationInput accepts both headered loop CSV and pasted pairs", () => {
  const csv = [
    "timestamp,pv,sp,op",
    ...Array.from({ length: 12 }, (_, i) => `2026-01-01T00:00:${String(i).padStart(2, "0")}Z,${50 + i},50,${40 + i}`),
  ].join("\n");
  const parsedCsv = parseCharacterizationInput(csv);
  assert.equal(parsedCsv.sourceFormat, "csv");
  assert.equal(parsedCsv.sampleCount, 12);
  assert.equal(parsedCsv.u[0], 40);
  assert.equal(parsedCsv.y[0], 50);

  const pairs = Array.from({ length: 10 }, (_, i) => `${40 + i}, ${50 + i}`).join("\n");
  const parsedPairs = parseCharacterizationInput(pairs);
  assert.equal(parsedPairs.sourceFormat, "pairs");
  assert.equal(parsedPairs.sampleCount, 10);

  assert.throws(() => parseCharacterizationInput("time,sp\n0,50\n1,50"));
  assert.throws(() => parseCharacterizationInput("1,2\n3,4"));
});

test("LPM and excitation fall back to offline TypeScript kernel on malformed API 200", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ classification: "not_a_real_class" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    const u = Array.from({ length: 16 }, (_, i) => 40 + Math.sin(i * 0.6) * 8 + (i % 5 === 0 ? 3 : 0));
    const y = Array.from({ length: 16 }, (_, i) => 55 + Math.sin((i - 2) * 0.6) * 4);

    const lpm = await diagnoseWithFallback(
      "lpm",
      { u, y, manual: false, u_min: 0, u_max: 100 },
      () => diagnoseLpm({ u, y, manual: false, uMin: 0, uMax: 100 }),
      assertLpmResponse,
    );
    assert.equal(lpm.execution, "offline-kernel");
    assert.equal(lpm.fallbackReason, "incompatible-response");

    const exc = await diagnoseWithFallback(
      "excitation",
      { u_series: u, y_series: y },
      () => screenExcitation(u, y),
      assertExcitationResponse,
    );
    assert.equal(exc.execution, "offline-kernel");
    assert.equal(exc.fallbackReason, "incompatible-response");
    assert.equal(exc.value.sampleSupport, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
