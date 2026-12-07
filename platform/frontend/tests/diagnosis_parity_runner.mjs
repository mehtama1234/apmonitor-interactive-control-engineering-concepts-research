import { auditRegimeDriftCsv } from "../src/lib/driftAudit.ts";
import { planEconomicDispatch } from "../src/lib/economicDispatch.ts";
import { auditSafetyShield } from "../src/lib/safetyAudit.ts";
import { analyzeUnitCsv, simulateFeedforwardRemediation } from "../src/lib/multiLoop.ts";
import { diagnoseLpm, screenExcitation } from "../src/lib/processCharacterization.ts";
import { relativeGainArray2x2 } from "../src/lib/rga.ts";
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8"));
const baseline = ["time,pv,sp,op"];
const current = ["time,pv,sp,op"];
for (let t = 0; t < 48; t++) {
  baseline.push(`${t},${(50 + 1.1 * Math.sin(0.3 * t)).toFixed(4)},50,${(45 + 2 * Math.cos(0.3 * t)).toFixed(4)}`);
  current.push(`${t},${(57.5 + 2.4 * Math.sin(0.3 * t)).toFixed(4)},50,${(64 + 4.5 * Math.cos(0.3 * t)).toFixed(4)}`);
}

const safety = auditSafetyShield(input.safety.pv, input.safety.sp, input.safety.safetyHi, 4, 0.5);
const economic = planEconomicDispatch(input.prices, 0.5, 0.25, 0.1, 0.05, null, 0.2);
const drift = auditRegimeDriftCsv(baseline.join("\n"), current.join("\n"));
const unitCsv = readFileSync(new URL("../public/examples/loop-doctor/unit-multi-loop.csv", import.meta.url), "utf8");
const crossLoop = analyzeUnitCsv(unitCsv);
const counterfactual = simulateFeedforwardRemediation(unitCsv, "PT-101", "LC-102", 3);
const rga = relativeGainArray2x2([[1, 2], [2, 1]]);
const charU = Array.from({ length: 32 }, (_, i) => 40 + Math.sin(i * 0.63) * 8 + (i % 7 === 0 ? 4 : 0));
const charY = Array.from({ length: 32 }, (_, i) => 55 + Math.sin((i - 2) * 0.63) * 5);
const lpm = { classification: diagnoseLpm({ u: charU, y: charY, manual: false, uMin: 0, uMax: 100 }) };
const excitation = screenExcitation(charU, charY);

const capture = (run) => {
  try { return { ok: true, value: run() }; }
  catch (error) { return { ok: false, reason: String(error?.message ?? error) }; }
};
const minSafetyPv = Array.from({ length: 20 }, (_, t) => 70 + (t === 10 ? 5 : 0));
const minSafetySp = Array(20).fill(70);
const fourHourPrices = [18, 24, 75, 40];
const seventyTwoHourPrices = Array.from({ length: 72 }, (_, t) => 20 + (t % 12));
const comparableDrift = auditRegimeDriftCsv(baseline.join("\n"), baseline.join("\n"));
const lowRows = ["time,pv,sp,op"];
for (let t = 0; t < 48; t++) lowRows.push(`${t},50,50,45`);
const lowExcitation = auditRegimeDriftCsv(baseline.join("\n"), lowRows.join("\n"));

const ambiguousRows = ["time,loop,pv,sp"];
const constantSourceRows = ["time,loop,pv,sp"];
const ambiguousSignal = [];
const targetSignal = [];
for (let t = 0; t < 120; t++) {
  const wave = Math.sin((2 * Math.PI * t) / 30);
  const source = 50 + wave;
  const target = 80 - 2 * wave;
  ambiguousRows.push(`${t},A1,${source.toFixed(4)},50`);
  ambiguousRows.push(`${t},B1,${target.toFixed(4)},80`);
  ambiguousSignal.push(source);
  targetSignal.push(target);
}
for (let t = 0; t < 48; t++) {
  constantSourceRows.push(`${t},A1,50,50`);
  constantSourceRows.push(`${t},B1,${(60 + Math.sin(t * 0.2)).toFixed(4)},60`);
}

const boundary = {
  safetyAtMinimumSamples: auditSafetyShield(minSafetyPv, minSafetySp, 80, 4, 0.5),
  safetyInvalidCeiling: capture(() => auditSafetyShield(minSafetyPv, minSafetySp, 70, 4, 0.5)),
  economicMinimumHorizon: planEconomicDispatch(fourHourPrices, 0.5, 0.5, 0, 0, 0, 0.2),
  economicMaximumHorizon: planEconomicDispatch(seventyTwoHourPrices, 0.5, 0.5, 0, 0, 71, 0.2),
  economicInvalidReserve: capture(() => planEconomicDispatch(fourHourPrices, 0.3, 0.5, 0.1, 0.05, null, 0.2)),
  driftComparable: comparableDrift,
  driftLowExcitation: lowExcitation,
  crossLoopAmbiguous: analyzeUnitCsv(ambiguousRows.join("\n")).links,
  counterfactualNoSupport: capture(() => simulateFeedforwardRemediation(constantSourceRows.join("\n"), "A1", "B1", 3)),
  rgaIdentity: relativeGainArray2x2([[1, 0], [0, 1]]),
  rgaIllConditioned: capture(() => relativeGainArray2x2([[1, 1], [1, 1 + 1e-12]])),
  lpmSaturated: { classification: diagnoseLpm({ u: Array.from({ length: 16 }, (_, i) => (i < 8 ? 100 : 50)), y: Array.from({ length: 16 }, (_, i) => 50 + i * 0.1) }) },
  lpmStiction: { classification: diagnoseLpm({ u: Array.from({ length: 16 }, (_, i) => 40 + i), y: Array.from({ length: 16 }, (_, i) => (i < 12 ? 50 : 55)) }) },
  lpmInvalidBounds: capture(() => diagnoseLpm({ u: charU, y: charY, uMin: 100, uMax: 0 })),
  excitationConfounded: screenExcitation(charU, charU.map((v) => 10 + 2 * v)),
  excitationTooShort: capture(() => screenExcitation([1, 2, 3], [1, 2, 3])),
};
process.stdout.write(JSON.stringify({ safety, economic, drift, crossLoop, counterfactual, rga, lpm, excitation, boundary }));
