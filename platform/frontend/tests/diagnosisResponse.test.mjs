import test from "node:test";
import assert from "node:assert/strict";
import {
  assertCounterfactualResponse,
  assertCrossLoopResponse,
  assertDriftResponse,
  assertEconomicResponse,
  assertExcitationResponse,
  assertLpmResponse,
  assertRgaResponse,
  assertSafetyResponse,
} from "../src/lib/diagnosisResponse.ts";
import { diagnoseWithFallback } from "../src/lib/api.ts";

const drift = {
  mahalanobisDistance: 1, threshold: 3, regimeStatus: "healthy_comparable",
  vmGate: "OPEN — within baseline operating envelope",
  comparable: true, maeBaseline: 1, maeCurrent: 1, stdBaseline: 2, stdCurrent: 2,
  stdRatio: 1, meanShift: 0, plainExplanation: "within envelope",
};
const safety = {
  safetyHi: 80, alpha: 0.5, naiveMaxPv: 75, noResetMaxPv: 74, controlOsMaxPv: 73,
  naiveViolations: 0, noResetViolations: 0, controlOsViolations: 0,
  noResetPeakIntegrator: 2, controlOsPeakIntegrator: 1, cbfInterventions: 0,
  naiveY: [70, 71, 72], noResetY: [70, 71, 72], controlOsY: [70, 71, 72],
  uNom: [1, 2, 3], uSafe: [1, 2, 3], plainExplanation: "within limit",
};
const economic = {
  horizonHours: 4, prices: [10, 20, 30, 40], reserveFloor: 0.2, contingencyHour: 2,
  contingencyDraw: 0.2, unshieldedCost: 1, shieldedCost: 2, reserveInsuranceCost: 1,
  unshieldedMinSoc: 0.3, shieldedMinSoc: 0.4, unshieldedShortfall: 0, shieldedShortfall: 0,
  unshieldedTrip: false, shieldedTrip: false, socUnshielded: [0.4, 0.3, 0.4, 0.5],
  socShielded: [0.5, 0.4, 0.5, 0.6], movesUnshielded: [0, 0, 0, 0], movesShielded: [0, 0, 0, 0],
  plainExplanation: "reserve",
};
const crossLoop = {
  loopCount: 2, samples: 24, links: [{ source: "A", target: "B", relation: "upstream_source",
    leadSamples: 2, correlation: 0.8, zeroLagCorrelation: 0.2, recommendation: "inspect upstream" }],
};
const counterfactual = {
  estimatedDisturbanceGain: 0.5, leadSamples: 2, iaeNaive: 10, iaeControlOs: 8,
  iaeReductionPct: 20, peakErrorNaive: 3, peakErrorControlOs: 2, cbfInterventions: 1,
  naiveY: [1, 2, 3], controlOsY: [1, 2, 3], uNom: [2, 2, 2], uSafe: [1, 2, 2],
  plainExplanation: "replay",
};
const rga = { rga: [[0.4, 0.6], [0.6, 0.4]] };
const lpm = { classification: "healthy" };
const excitation = {
  sampleSupport: true, rank: 3, correlation: 0.42, classification: "persistently_exciting",
};

test("all eight diagnosis response contracts accept complete results", () => {
  assert.equal(assertDriftResponse(drift), drift);
  assert.equal(assertSafetyResponse(safety, 3, 80, 0.5), safety);
  assert.equal(assertEconomicResponse(economic, [10, 20, 30, 40]), economic);
  assert.equal(assertCrossLoopResponse(crossLoop, 24, ["A", "B"]), crossLoop);
  assert.equal(assertCounterfactualResponse(counterfactual, 3, 2), counterfactual);
  assert.deepEqual(assertRgaResponse(rga), rga.rga);
  assert.equal(assertLpmResponse(lpm), "healthy");
  assert.deepEqual(assertExcitationResponse(excitation), excitation);
});

test("response contracts reject incomplete nested analysis results", () => {
  assert.throws(() => assertDriftResponse({ ...drift, stdRatio: undefined }));
  assert.throws(() => assertDriftResponse({ ...drift, regimeStatus: "regime_drift_hold_adaptation" }));
  assert.throws(() => assertDriftResponse({ ...drift, comparable: false }));
  assert.throws(() => assertSafetyResponse({ ...safety, controlOsY: [70, NaN, 72] }, 3, 80, 0.5));
  assert.throws(() => assertSafetyResponse({ ...safety, uSafe: [1, 2] }, 3, 80, 0.5));
  assert.throws(() => assertSafetyResponse(safety, 3, 70, 0.5));
  assert.throws(() => assertEconomicResponse({ ...economic, movesShielded: [0, 0] }, [10, 20, 30, 40]));
  assert.throws(() => assertEconomicResponse({ ...economic, shieldedTrip: undefined }, [10, 20, 30, 40]));
  assert.throws(() => assertEconomicResponse(economic, [10, 20, 30, 41]));
  assert.throws(() => assertCrossLoopResponse({ ...crossLoop, links: [{ ...crossLoop.links[0], recommendation: "" }] }, 24, ["A", "B"]));
  assert.throws(() => assertCrossLoopResponse({ ...crossLoop, samples: 23 }, 24, ["A", "B"]));
  assert.throws(() => assertCrossLoopResponse(crossLoop, 24, ["A", "C"]));
  assert.throws(() => assertCounterfactualResponse({ ...counterfactual, uSafe: [1, 2] }, 3, 2));
  assert.throws(() => assertCounterfactualResponse({ ...counterfactual, peakErrorNaive: undefined }, 3, 2));
  assert.throws(() => assertCounterfactualResponse(counterfactual, 3, 3));
  assert.throws(() => assertRgaResponse({ rga: [[1, 0], [0, Infinity]] }));
  assert.throws(() => assertLpmResponse({ classification: "unknown_mode" }));
  assert.throws(() => assertExcitationResponse({ ...excitation, sampleSupport: false }));
  assert.throws(() => assertExcitationResponse({ ...excitation, rank: 4 }));
  assert.throws(() => assertExcitationResponse({ ...excitation, correlation: NaN }));
});

test("incompatible successful API responses fall back to the offline kernel", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ comparable: true, mahalanobis_distance: 1 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
    const result = await diagnoseWithFallback(
      "drift",
      { baseline_pv: [1, 2], baseline_sp: [1, 1], current_pv: [2, 3], current_sp: [1, 1] },
      () => ({ source: "offline" }),
      (value) => assertDriftResponse(value),
    );
    assert.deepEqual(result.value, { source: "offline" });
    assert.equal(result.execution, "offline-kernel");
    assert.equal(result.fallbackReason, "incompatible-response");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
