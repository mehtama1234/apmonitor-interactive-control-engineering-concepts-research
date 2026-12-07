type RecordValue = Record<string, unknown>;

function record(value: unknown, label: string): RecordValue {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error(`Unexpected ${label} response shape.`);
  return value as RecordValue;
}

function number(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function finiteNumbers(value: unknown, label: string, length?: number): number[] {
  if (!Array.isArray(value) || value.some((item) => !number(item)) ||
      (length !== undefined && value.length !== length))
    throw Error(`Unexpected ${label} response shape.`);
  return value as number[];
}

function text(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function assertDriftResponse(value: unknown): RecordValue {
  const result = record(value, "drift-audit");
  const numeric = ["mahalanobisDistance", "threshold", "maeBaseline", "maeCurrent", "stdBaseline",
    "stdCurrent", "stdRatio", "meanShift"];
  const regimes = ["healthy_comparable", "low_excitation_unidentifiable", "regime_drift_hold_adaptation"];
  const gates: Record<string, string> = {
    healthy_comparable: "OPEN — within baseline operating envelope",
    low_excitation_unidentifiable: "HOLD — insufficient current excitation (sample_support)",
    regime_drift_hold_adaptation: "HOLD — regime drift detected (D >= 3.0)",
  };
  if (numeric.some((key) => !number(result[key])) || typeof result.comparable !== "boolean" ||
      !regimes.includes(String(result.regimeStatus)) || result.threshold !== 3 ||
      result.comparable !== (result.regimeStatus === "healthy_comparable") ||
      result.vmGate !== gates[String(result.regimeStatus)] || !text(result.plainExplanation))
    throw Error("Unexpected drift-audit response shape.");
  return result;
}

export function assertSafetyResponse(value: unknown, sampleCount: number, expectedSafetyHi: number, expectedAlpha: number): RecordValue {
  const result = record(value, "safety-shield");
  const numeric = ["safetyHi", "alpha", "naiveMaxPv", "noResetMaxPv", "controlOsMaxPv", "naiveViolations",
    "noResetViolations", "controlOsViolations", "noResetPeakIntegrator", "controlOsPeakIntegrator", "cbfInterventions"];
  const arrays = ["naiveY", "noResetY", "controlOsY", "uNom", "uSafe"];
  if (numeric.some((key) => !number(result[key])) || !text(result.plainExplanation) ||
      Math.abs(Number(result.safetyHi) - expectedSafetyHi) > 0.000051 ||
      Math.abs(Number(result.alpha) - expectedAlpha) > 0.000051)
    throw Error("Unexpected safety-shield response shape.");
  for (const key of arrays) finiteNumbers(result[key], `safety-shield ${key}`, sampleCount);
  return result;
}

export function assertEconomicResponse(value: unknown, expectedPrices: number[]): RecordValue {
  const result = record(value, "economic-dispatch");
  const contingencyHour = result.contingencyHour;
  const horizon = expectedPrices.length;
  const numeric = ["horizonHours", "reserveFloor", "contingencyHour", "contingencyDraw", "unshieldedCost",
    "shieldedCost", "reserveInsuranceCost", "unshieldedMinSoc", "shieldedMinSoc", "unshieldedShortfall", "shieldedShortfall"];
  const arrays = ["prices", "socUnshielded", "socShielded", "movesUnshielded", "movesShielded"];
  if (numeric.some((key) => !number(result[key])) || result.horizonHours !== horizon ||
      !number(contingencyHour) || !Number.isInteger(contingencyHour) || contingencyHour < 0 || contingencyHour >= horizon ||
      typeof result.unshieldedTrip !== "boolean" || typeof result.shieldedTrip !== "boolean" ||
      !text(result.plainExplanation))
    throw Error("Unexpected economic-dispatch response shape.");
  const prices = finiteNumbers(result.prices, "economic-dispatch prices", horizon);
  if (prices.some((price, index) => Math.abs(price - expectedPrices[index]) > 0.000051))
    throw Error("Economic-dispatch response prices do not match the submitted tariff.");
  for (const key of arrays.slice(1)) finiteNumbers(result[key], `economic-dispatch ${key}`, horizon);
  return result;
}

export type CrossLoopResponseLink = {
  source: string;
  target: string;
  relation: "upstream_source" | "ambiguous_common_cycle" | "coupling_conflict";
  leadSamples: number;
  correlation: number;
  zeroLagCorrelation: number;
  recommendation: string;
};

export function assertCrossLoopResponse(value: unknown, expectedSamples: number, expectedLoopIds: string[]):
  RecordValue & { loopCount: number; samples: number; links: CrossLoopResponseLink[] } {
  const result = record(value, "cross-loop");
  if (!number(result.loopCount) || result.loopCount !== expectedLoopIds.length ||
      result.samples !== expectedSamples || !Array.isArray(result.links))
    throw Error("Unexpected cross-loop response shape.");
  const relations = ["upstream_source", "ambiguous_common_cycle", "coupling_conflict"];
  for (const item of result.links) {
    const link = record(item, "cross-loop link");
    if (!text(link.source) || !text(link.target) || link.source === link.target ||
        !expectedLoopIds.includes(link.source) || !expectedLoopIds.includes(link.target) ||
        !relations.includes(String(link.relation)) ||
        !number(link.leadSamples) || !Number.isInteger(link.leadSamples) || link.leadSamples < 0 || link.leadSamples > 60 ||
        !number(link.correlation) || Math.abs(link.correlation) > 1 ||
        !number(link.zeroLagCorrelation) || Math.abs(link.zeroLagCorrelation) > 1 || !text(link.recommendation))
      throw Error("Unexpected cross-loop link response shape.");
  }
  return result as RecordValue & { loopCount: number; samples: number; links: CrossLoopResponseLink[] };
}

export function assertCounterfactualResponse(value: unknown, sampleCount: number, expectedLeadSamples: number): RecordValue & {
  estimatedDisturbanceGain: number;
  leadSamples: number;
  iaeNaive: number;
  iaeControlOs: number;
  iaeReductionPct: number;
  peakErrorNaive: number;
  peakErrorControlOs: number;
  cbfInterventions: number;
  naiveY: number[];
  controlOsY: number[];
  uNom: number[];
  uSafe: number[];
  plainExplanation: string;
} {
  const result = record(value, "counterfactual");
  const numeric = ["estimatedDisturbanceGain", "leadSamples", "iaeNaive", "iaeControlOs", "iaeReductionPct",
    "peakErrorNaive", "peakErrorControlOs", "cbfInterventions"];
  const arrays = ["naiveY", "controlOsY", "uNom", "uSafe"];
  if (numeric.some((key) => !number(result[key])) || result.leadSamples !== expectedLeadSamples ||
      !Number.isInteger(result.cbfInterventions) || !text(result.plainExplanation))
    throw Error("Unexpected counterfactual response shape.");
  for (const key of arrays) finiteNumbers(result[key], `counterfactual ${key}`, sampleCount);
  return result as RecordValue & {
    estimatedDisturbanceGain: number;
    leadSamples: number;
    iaeNaive: number;
    iaeControlOs: number;
    iaeReductionPct: number;
    peakErrorNaive: number;
    peakErrorControlOs: number;
    cbfInterventions: number;
    naiveY: number[];
    controlOsY: number[];
    uNom: number[];
    uSafe: number[];
    plainExplanation: string;
  };
}

export function assertRgaResponse(value: unknown, order = 2): number[][] {
  const result = record(value, "RGA");
  if (!Array.isArray(result.rga) || result.rga.length !== order ||
      result.rga.some((row) => !Array.isArray(row) || row.length !== order || row.some((item) => !number(item))))
    throw Error("Unexpected RGA response shape.");
  return result.rga as number[][];
}

const LPM_CLASSES = [
  "manual_mode",
  "saturated",
  "valve_stiction",
  "disturbance_coupled",
  "oscillating_tuning",
  "healthy",
] as const;

const EXCITATION_CLASSES = [
  "persistently_exciting",
  "possible_closed_loop_confounding",
] as const;

export function assertLpmResponse(value: unknown): (typeof LPM_CLASSES)[number] {
  const result = record(value, "LPM");
  if (!text(result.classification) || !LPM_CLASSES.includes(result.classification as (typeof LPM_CLASSES)[number]))
    throw Error("Unexpected LPM response shape.");
  return result.classification as (typeof LPM_CLASSES)[number];
}

export function assertExcitationResponse(value: unknown): {
  sampleSupport: boolean;
  rank: number;
  correlation: number;
  classification: (typeof EXCITATION_CLASSES)[number];
} {
  const result = record(value, "excitation");
  if (
    typeof result.sampleSupport !== "boolean" ||
    !number(result.rank) ||
    !Number.isInteger(result.rank) ||
    result.rank < 0 ||
    result.rank > 3 ||
    !number(result.correlation) ||
    Math.abs(result.correlation) > 1.000001 ||
    !text(result.classification) ||
    !EXCITATION_CLASSES.includes(result.classification as (typeof EXCITATION_CLASSES)[number]) ||
    result.sampleSupport !== (result.classification === "persistently_exciting")
  ) {
    throw Error("Unexpected excitation response shape.");
  }
  return {
    sampleSupport: result.sampleSupport,
    rank: result.rank,
    correlation: result.correlation,
    classification: result.classification as (typeof EXCITATION_CLASSES)[number],
  };
}
