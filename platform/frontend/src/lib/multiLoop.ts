import { describeTimeAxis, formatDataRowPositions } from "./sourceScope.js";
import { parseCsv, parseFiniteCsvNumber } from "./csvParser.js";
import { assertCrossLoopWork, maxCrossLoopCount, maxDiagnosisSamples } from "./analysisLimits.ts";

export type CrossLoopRelation =
  | "upstream_source"
  | "coupling_conflict"
  | "ambiguous_common_cycle";

export type CrossLoopLink = {
  source: string;
  target: string;
  relation: CrossLoopRelation;
  leadSamples: number;
  correlation: number;
  zeroLagCorrelation: number;
  recommendation: string;
};

export type UnitLoopStatus = {
  loop: string;
  samples: number;
  trackingMae: number;
  role: "upstream_driver" | "downstream_affected" | "coupled" | "ambiguous_cycle" | "isolated";
};

export type UnitAnalysis = {
  loopCount: number;
  alignedSamples: number;
  loops: UnitLoopStatus[];
  links: CrossLoopLink[];
};

function assertCrossLoopSize(loopCount: number, samples: number, maxLag: number): void {
  if (loopCount > maxCrossLoopCount)
    throw Error(`Cross-loop analysis supports at most ${maxCrossLoopCount} loops.`);
  if (samples > maxDiagnosisSamples)
    throw Error(`Cross-loop analysis supports at most ${maxDiagnosisSamples} aligned samples.`);
  if (!Number.isInteger(maxLag) || maxLag < 1 || maxLag > 60)
    throw Error("max_lag must be between 1 and 60.");
  assertCrossLoopWork(loopCount, samples, maxLag);
}

type AlignedUnitCsv = {
  ids: string[];
  times: string[];
  rowsByLoop: Map<string, Map<string, { pv: number; sp: number; row: number }>>;
  sourceRows: number;
  validRows: number;
  validRowPositions: number[];
  invalidRowPositions: number[];
};

function alignedUnitCsv(input: string, maxLag: number): AlignedUnitCsv {
  const csv = parseCsv(input);
  const idx = (names: string[]) => csv.headers.findIndex((h) => names.includes(h.trim().toLowerCase()));
  const iTime = idx(["timestamp", "time", "sample"]);
  const iLoop = idx(["loop", "tag", "loop_id"]);
  const iPv = idx(["pv", "value"]);
  const iSp = idx(["sp", "setpoint", "target"]);
  if (iTime < 0 || iLoop < 0 || iPv < 0 || iSp < 0)
    throw Error("Multi-loop CSV requires timestamp/time, loop, pv, and sp columns.");
  const byLoop = new Map<string, Map<string, { pv: number; sp: number; row: number }>>();
  const timeOrder: string[] = [];
  const seen = new Set<string>();
  let validRows = 0;
  const validRowPositions: number[] = [];
  const invalidRowPositions: number[] = [];
  for (const [rowIndex, row] of csv.rows.entries()) {
    const time = row[iTime]?.trim(), loop = row[iLoop]?.trim();
    const pv = parseFiniteCsvNumber(row[iPv]);
    const sp = parseFiniteCsvNumber(row[iSp]);
    if (!time || !loop || pv === undefined || sp === undefined) {
      invalidRowPositions.push(rowIndex + 1);
      continue;
    }
    validRows += 1;
    validRowPositions.push(rowIndex + 1);
    if (!seen.has(time)) { seen.add(time); timeOrder.push(time); }
    if (!byLoop.has(loop)) byLoop.set(loop, new Map());
    byLoop.get(loop)!.set(time, { pv, sp, row: rowIndex + 1 });
  }
  const ids = [...byLoop.keys()].sort();
  if (ids.length < 2) throw Error("Supply at least two distinct loops for cross-loop attribution.");
  if (ids.length > maxCrossLoopCount) throw Error(`Cross-loop analysis supports at most ${maxCrossLoopCount} loops.`);
  const times = timeOrder.filter((time) => ids.every((id) => byLoop.get(id)!.has(time)));
  if (times.length < 24) throw Error("Need at least 24 aligned timestamps shared across all loops.");
  assertCrossLoopSize(ids.length, times.length, maxLag);
  return { ids, times, rowsByLoop: byLoop, sourceRows: csv.rows.length, validRows, validRowPositions, invalidRowPositions };
}

function payloadFromAlignedCsv(aligned: AlignedUnitCsv, maxLag: number) {
  const { ids, times, rowsByLoop } = aligned;
  return {
    loops: Object.fromEntries(ids.map((id) => [id, {
      pv: times.map((time) => rowsByLoop.get(id)!.get(time)!.pv),
      sp: times.map((time) => rowsByLoop.get(id)!.get(time)!.sp),
    }])),
    max_lag: maxLag,
  };
}

function inputScopeFromAlignedCsv(aligned: AlignedUnitCsv): string {
  const { ids, times, rowsByLoop, sourceRows } = aligned;
  let firstRow = Number.MAX_SAFE_INTEGER;
  let lastRow = 0;
  const contributingRows = new Set<number>();
  for (const time of times) {
    for (const id of ids) {
      const row = rowsByLoop.get(id)!.get(time)!.row;
      contributingRows.add(row);
      firstRow = Math.min(firstRow, row);
      lastRow = Math.max(lastRow, row);
    }
  }
  const invalidRows = sourceRows - aligned.validRows;
  const validRowsOutsideAnalysis = aligned.validRowPositions.filter((row) => !contributingRows.has(row));
  return `${times.length} aligned timestamps across ${ids.join(", ")}; contributing data-row positions ${firstRow}–${lastRow} of ${sourceRows} after blank-line removal; ${describeTimeAxis(times)}. ${validRowsOutsideAnalysis.length} valid duplicate or unaligned rows excluded (rows ${formatDataRowPositions(validRowsOutsideAnalysis)}); ${invalidRows} invalid rows excluded (rows ${formatDataRowPositions(aligned.invalidRowPositions)}).`;
}

export function crossLoopPayloadWithScopeFromCsv(input: string, maxLag = 12): {
  payload: ReturnType<typeof payloadFromAlignedCsv>;
  inputScope: string;
} {
  const aligned = alignedUnitCsv(input, maxLag);
  return {
    payload: payloadFromAlignedCsv(aligned, maxLag),
    inputScope: inputScopeFromAlignedCsv(aligned),
  };
}

export function crossLoopPayloadFromCsv(input: string, maxLag = 12): {
  loops: Record<string, { pv: number[]; sp: number[] }>;
  max_lag: number;
} {
  return crossLoopPayloadWithScopeFromCsv(input, maxLag).payload;
}

function corrAt(a: number[], b: number[], lag: number): number {
  const n = a.length;
  const startA = lag < 0 ? -lag : 0;
  const startB = lag > 0 ? lag : 0;
  const len = n - Math.abs(lag);
  if (len < 16) return 0;
  let sumA = 0, sumB = 0;
  for (let i = 0; i < len; i++) {
    sumA += a[startA + i];
    sumB += b[startB + i];
  }
  const mA = sumA / len, mB = sumB / len;
  let xy = 0, xx = 0, yy = 0;
  for (let i = 0; i < len; i++) {
    const da = a[startA + i] - mA;
    const db = b[startB + i] - mB;
    xy += da * db;
    xx += da * da;
    yy += db * db;
  }
  return xx > 1e-12 && yy > 1e-12 ? xy / Math.sqrt(xx * yy) : 0;
}

export function analyzeUnitCsv(input: string, maxLag = 12): UnitAnalysis {
  const csv = parseCsv(input);
  const idx = (names: string[]) =>
    csv.headers.findIndex((h) => names.includes(h.trim().toLowerCase()));
  const iTime = idx(["timestamp", "time", "sample"]);
  const iLoop = idx(["loop", "tag", "loop_id"]);
  const iPv = idx(["pv", "value"]);
  const iSp = idx(["sp", "setpoint", "target"]);
  if (iTime < 0 || iLoop < 0 || iPv < 0 || iSp < 0) {
    throw Error("Multi-loop CSV requires timestamp/time, loop, pv, and sp columns.");
  }

  const byLoop = new Map<string, Map<string, { pv: number; sp: number }>>();
  const timeOrder: string[] = [];
  const seenTimes = new Set<string>();

  for (let r = 0; r < csv.rows.length; r++) {
    const row = csv.rows[r];
    const t = row[iTime]?.trim();
    const lid = row[iLoop]?.trim();
    const pv = parseFiniteCsvNumber(row[iPv]);
    const sp = parseFiniteCsvNumber(row[iSp]);
    if (!t || !lid || pv === undefined || sp === undefined) continue;
    if (!seenTimes.has(t)) {
      seenTimes.add(t);
      timeOrder.push(t);
    }
    if (!byLoop.has(lid)) byLoop.set(lid, new Map());
    byLoop.get(lid)!.set(t, { pv, sp });
  }

  const ids = [...byLoop.keys()].sort();
  if (ids.length < 2) {
    throw Error("Supply at least two distinct loops for cross-loop attribution.");
  }
  if (ids.length > maxCrossLoopCount) throw Error(`Cross-loop analysis supports at most ${maxCrossLoopCount} loops.`);
  const commonTimes = timeOrder.filter((t) => ids.every((id) => byLoop.get(id)!.has(t)));
  if (commonTimes.length < 24) {
    throw Error("Need at least 24 aligned timestamps shared across all loops.");
  }

  const series = new Map<string, { pv: number[]; err: number[]; mae: number }>();
  for (const id of ids) {
    const pv: number[] = [];
    const err: number[] = [];
    let absSum = 0;
    const map = byLoop.get(id)!;
    for (const t of commonTimes) {
      const pt = map.get(t)!;
      pv.push(pt.pv);
      const e = pt.pv - pt.sp;
      err.push(e);
      absSum += Math.abs(e);
    }
    series.set(id, { pv, err, mae: absSum / commonTimes.length });
  }

  const n = commonTimes.length;
  const lagCap = Math.min(maxLag, Math.floor(n / 4));
  assertCrossLoopSize(ids.length, n, maxLag);
  const links: CrossLoopLink[] = [];

  for (const src of ids) {
    for (const dst of ids) {
      if (src === dst) continue;
      const a = series.get(src)!.pv;
      const b = series.get(dst)!.err;
      const r0 = corrAt(a, b, 0);
      let bestPosLag = 1, bestPosR = 0;
      for (let lag = 1; lag <= lagCap; lag++) {
        const r = corrAt(a, b, lag);
        if (Math.abs(r) > Math.abs(bestPosR)) {
          bestPosLag = lag;
          bestPosR = r;
        }
      }
      let bestNegR = 0;
      for (let lag = -lagCap; lag <= -1; lag++) {
        const r = corrAt(a, b, lag);
        if (Math.abs(r) > Math.abs(bestNegR)) bestNegR = r;
      }

      const peak = Math.max(Math.abs(r0), Math.abs(bestPosR), Math.abs(bestNegR));
      if (peak < 0.65) continue;

      let relation: CrossLoopRelation;
      let leadSamples = 0;
      let correlation = r0;
      let recommendation = "";

      if (
        Math.abs(bestPosR) >= 0.65 &&
        Math.abs(bestPosR) > Math.abs(r0) + 0.05 &&
        Math.abs(bestPosR) > Math.abs(bestNegR) + 0.05
      ) {
        relation = "upstream_source";
        leadSamples = bestPosLag;
        correlation = bestPosR;
        recommendation = `Upstream loop ${src} leads ${dst} error by ${leadSamples} samples; evaluate feedforward or cascade from ${src}.`;
      } else if (
        Math.abs(r0) >= 0.65 &&
        Math.abs(bestPosR) - Math.abs(r0) <= 0.05 &&
        Math.abs(bestNegR) - Math.abs(r0) <= 0.05
      ) {
        relation = "ambiguous_common_cycle";
        recommendation = `Simultaneous cycle (lag=0) between ${src} and ${dst}; cannot assign upstream direction from these two loops alone.`;
      } else if (
        Math.abs(bestPosR) >= 0.65 &&
        Math.abs(bestNegR) >= 0.65 &&
        Math.abs(Math.abs(bestPosR) - Math.abs(bestNegR)) <= 0.05
      ) {
        relation = "coupling_conflict";
        recommendation = `Symmetric bidirectional coupling between ${src} and ${dst}; check RGA pairing and decoupling.`;
      } else {
        continue;
      }

      links.push({
        source: src,
        target: dst,
        relation,
        leadSamples,
        correlation: Number(correlation.toFixed(4)),
        zeroLagCorrelation: Number(r0.toFixed(4)),
        recommendation,
      });
    }
  }

  const loops: UnitLoopStatus[] = ids.map((id) => {
    const out = links.filter((l) => l.source === id);
    const inc = links.filter((l) => l.target === id);
    let role: UnitLoopStatus["role"] = "isolated";
    if (out.some((l) => l.relation === "coupling_conflict") || inc.some((l) => l.relation === "coupling_conflict")) {
      role = "coupled";
    } else if (out.some((l) => l.relation === "upstream_source")) {
      role = "upstream_driver";
    } else if (inc.some((l) => l.relation === "upstream_source")) {
      role = "downstream_affected";
    } else if (out.some((l) => l.relation === "ambiguous_common_cycle") || inc.some((l) => l.relation === "ambiguous_common_cycle")) {
      role = "ambiguous_cycle";
    }
    return {
      loop: id,
      samples: n,
      trackingMae: Number(series.get(id)!.mae.toFixed(4)),
      role,
    };
  });

  return { loopCount: ids.length, alignedSamples: n, loops, links };
}

export type CounterfactualResult = {
  source: string;
  target: string;
  leadSamples: number;
  estimatedGain: number;
  sampleSupportStd: number;
  safetyHi: number | null;
  cbfInterventions: number;
  iaeNaive: number;
  iaeControlOs: number;
  iaeReductionPct: number;
  peakNaive: number;
  peakControlOs: number;
  naiveY: number[];
  controlOsY: number[];
  sp: number[];
  uNom: number[];
  uSafe: number[];
  plainExplanation: string;
};

export function counterfactualPayloadFromCsv(
  input: string,
  sourceId: string,
  targetId: string,
  leadSamples: number,
  safetyHi: number | null = null,
): {
  upstream_pv: number[];
  downstream_pv: number[];
  downstream_sp: number[];
  lead_samples: number;
  safety_hi: number | null;
  u_min: number;
  u_max: number;
  sp: number[];
} {
  const csv = parseCsv(input);
  const idx = (names: string[]) => csv.headers.findIndex((h) => names.includes(h.trim().toLowerCase()));
  const iTime = idx(["timestamp", "time", "sample"]), iLoop = idx(["loop", "tag", "loop_id"]);
  const iPv = idx(["pv", "value"]), iSp = idx(["sp", "setpoint", "target"]);
  if (iTime < 0 || iLoop < 0 || iPv < 0 || iSp < 0)
    throw Error("Multi-loop CSV requires timestamp/time, loop, pv, and sp columns.");
  const src = new Map<string, number>(), dst = new Map<string, { pv: number; sp: number }>(), order: string[] = [];
  for (const row of csv.rows) {
    const time = row[iTime]?.trim(), loop = row[iLoop]?.trim();
    const pv = parseFiniteCsvNumber(row[iPv]), sp = parseFiniteCsvNumber(row[iSp]);
    if (!time || !loop || pv === undefined || sp === undefined) continue;
    if (loop === sourceId) { if (!src.has(time)) order.push(time); src.set(time, pv); }
    else if (loop === targetId) dst.set(time, { pv, sp });
  }
  const times = order.filter((time) => dst.has(time));
  if (times.length < 24 || leadSamples < 1 || leadSamples >= times.length / 2)
    throw Error("Insufficient aligned samples or invalid lead_samples.");
  if (times.length > maxDiagnosisSamples)
    throw Error(`Counterfactual analysis supports at most ${maxDiagnosisSamples} aligned samples.`);
  const downstream = times.map((time) => dst.get(time)!);
  return {
    upstream_pv: times.map((time) => src.get(time)!),
    downstream_pv: downstream.map((point) => point.pv),
    downstream_sp: downstream.map((point) => point.sp),
    lead_samples: leadSamples,
    safety_hi: safetyHi,
    u_min: 0,
    u_max: 100,
    sp: downstream.map((point) => point.sp),
  };
}

export function counterfactualInputScopeFromCsv(
  input: string,
  sourceId: string,
  targetId: string,
): string {
  const csv = parseCsv(input);
  const idx = (names: string[]) => csv.headers.findIndex((h) => names.includes(h.trim().toLowerCase()));
  const iTime = idx(["timestamp", "time", "sample"]), iLoop = idx(["loop", "tag", "loop_id"]);
  const iPv = idx(["pv", "value"]), iSp = idx(["sp", "setpoint", "target"]);
  if (iTime < 0 || iLoop < 0 || iPv < 0 || iSp < 0)
    throw Error("Multi-loop CSV requires timestamp/time, loop, pv, and sp columns.");
  const src = new Map<string, number>(), dst = new Map<string, number>(), order: string[] = [];
  let validRows = 0;
  let pairRows = 0;
  const invalidRowPositions: number[] = [];
  const pairRowPositions: number[] = [];
  const otherLoopRowPositions: number[] = [];
  for (const [rowIndex, row] of csv.rows.entries()) {
    const time = row[iTime]?.trim(), loop = row[iLoop]?.trim();
    const pv = parseFiniteCsvNumber(row[iPv]), sp = parseFiniteCsvNumber(row[iSp]);
    if (!time || !loop || pv === undefined || sp === undefined) {
      invalidRowPositions.push(rowIndex + 1);
      continue;
    }
    validRows += 1;
    if (loop === sourceId) {
      pairRows += 1;
      pairRowPositions.push(rowIndex + 1);
      if (!src.has(time)) order.push(time);
      src.set(time, rowIndex + 1);
    } else if (loop === targetId) {
      pairRows += 1;
      pairRowPositions.push(rowIndex + 1);
      dst.set(time, rowIndex + 1);
    } else otherLoopRowPositions.push(rowIndex + 1);
  }
  const times = order.filter((time) => dst.has(time));
  if (times.length < 24) throw Error("Insufficient aligned samples for the selected loop pair.");
  let firstRow = Number.MAX_SAFE_INTEGER;
  let lastRow = 0;
  const contributingRows = new Set<number>();
  for (const time of times) {
    for (const row of [src.get(time)!, dst.get(time)!]) {
      contributingRows.add(row);
      firstRow = Math.min(firstRow, row);
      lastRow = Math.max(lastRow, row);
    }
  }
  const invalidRows = csv.rows.length - validRows;
  const otherLoopRows = validRows - pairRows;
  const pairRowsOutsideAnalysis = pairRowPositions.filter((row) => !contributingRows.has(row));
  return `${times.length} aligned samples for ${sourceId} → ${targetId}; contributing data-row positions ${firstRow}–${lastRow} of ${csv.rows.length} after blank-line removal; ${describeTimeAxis(times)}. ${otherLoopRows} valid rows from other loops excluded (rows ${formatDataRowPositions(otherLoopRowPositions)}); ${pairRowsOutsideAnalysis.length} duplicate or unaligned pair rows excluded (rows ${formatDataRowPositions(pairRowsOutsideAnalysis)}); ${invalidRows} invalid rows excluded (rows ${formatDataRowPositions(invalidRowPositions)}).`;
}

function cbfSafetyFilterScalar(
  y: number,
  uDev: number,
  safetyHi: number,
  tau: number,
  alpha: number,
  uDevMin: number,
  uDevMax: number,
): { selected: number; intervened: boolean } {
  const slope = -1.0 / tau;
  const margin = alpha * (safetyHi - y);
  let lo = uDevMin;
  let hi = uDevMax;
  if (slope > 0) {
    lo = Math.max(lo, -margin / slope);
  } else if (slope < 0) {
    hi = Math.min(hi, -margin / slope);
  } else if (margin < 0) {
    throw Error("Infeasible barrier");
  }
  if (lo > hi) {
    hi = lo;
  }
  const selected = Math.max(lo, Math.min(uDev, hi));
  return { selected, intervened: Math.abs(selected - uDev) > 1e-9 };
}

export function simulateFeedforwardRemediation(
  input: string,
  sourceId: string,
  targetId: string,
  leadSamples: number,
  safetyHi: number | null = null,
): CounterfactualResult {
  const csv = parseCsv(input);
  const idx = (names: string[]) =>
    csv.headers.findIndex((h) => names.includes(h.trim().toLowerCase()));
  const iTime = idx(["timestamp", "time", "sample"]);
  const iLoop = idx(["loop", "tag", "loop_id"]);
  const iPv = idx(["pv", "value"]);
  const iSp = idx(["sp", "setpoint", "target"]);
  if (iTime < 0 || iLoop < 0 || iPv < 0 || iSp < 0) {
    throw Error("Multi-loop CSV requires timestamp/time, loop, pv, and sp columns.");
  }

  const srcMap = new Map<string, { pv: number; sp: number }>();
  const dstMap = new Map<string, { pv: number; sp: number }>();
  const order: string[] = [];
  for (const row of csv.rows) {
    const t = row[iTime]?.trim();
    const lid = row[iLoop]?.trim();
    const pv = parseFiniteCsvNumber(row[iPv]);
    const sp = parseFiniteCsvNumber(row[iSp]);
    if (!t || !lid || pv === undefined || sp === undefined) continue;
    if (lid === sourceId) {
      if (!srcMap.has(t)) order.push(t);
      srcMap.set(t, { pv, sp });
    } else if (lid === targetId) {
      dstMap.set(t, { pv, sp });
    }
  }
  const times = order.filter((t) => dstMap.has(t));
  if (times.length < 24 || leadSamples < 1 || leadSamples >= times.length / 2) {
    throw Error("Insufficient aligned samples or invalid lead_samples.");
  }
  if (times.length > maxDiagnosisSamples)
    throw Error(`Counterfactual analysis supports at most ${maxDiagnosisSamples} aligned samples.`);

  const uPv = times.map((t) => srcMap.get(t)!.pv);
  const yPv = times.map((t) => dstMap.get(t)!.pv);
  const sp = times.map((t) => dstMap.get(t)!.sp);
  const uMean = uPv.reduce((s, v) => s + v, 0) / uPv.length;
  const sampleSupportStd = Math.sqrt(
    uPv.reduce((s, v) => s + (v - uMean) ** 2, 0) / uPv.length,
  );
  if (sampleSupportStd <= 1e-8) {
    throw Error("Upstream signal lacks sample_support variation.");
  }

  const du = uPv.map((v) => v - uPv[0]);
  const err = yPv.map((v, i) => v - sp[i]);

  let num = 0, den = 0;
  for (let i = leadSamples; i < times.length; i++) {
    num += du[i - leadSamples] * err[i];
    den += du[i - leadSamples] * du[i - leadSamples];
  }
  if (den <= 1e-10) throw Error("Upstream signal lacks sample_support variation.");
  const distGain = Math.max(-5, Math.min(5, num / den));
  const tau = 4.0;
  const dTrue = times.map((_, k) => (k >= leadSamples ? distGain * du[k - leadSamples] : 0));

  const run = (useFf: boolean) => {
    let y = sp[0], integ = 0, cbfHits = 0;
    const ys: number[] = [];
    const uNoms: number[] = [];
    const uSafes: number[] = [];
    const kc = 0.85, ti = 4.0;
    for (let k = 0; k < times.length; k++) {
      const e = sp[k] - y;
      const ff = useFf && k >= leadSamples ? -distGain * du[k - leadSamples] : 0;
      const uNom = 50 + kc * e + integ + ff;
      const uCmd = Math.max(0, Math.min(100, uNom));
      let uSafe = uCmd;
      if (useFf && safetyHi !== null && Number.isFinite(safetyHi)) {
        const res = cbfSafetyFilterScalar(y, uCmd - 50, safetyHi, tau, 0.5, -50, 50);
        uSafe = 50 + res.selected;
        if (res.intervened) cbfHits += 1;
      }
      integ += (kc / ti) * e + 0.5 * (uSafe - uNom);
      y = y + (-(y - sp[k]) + (uSafe - 50) + dTrue[k]) / tau;
      ys.push(Number(y.toFixed(4)));
      uNoms.push(Number(uNom.toFixed(4)));
      uSafes.push(Number(uSafe.toFixed(4)));
    }
    const iae = ys.reduce((s, v, k) => s + Math.abs(v - sp[k]), 0);
    const peak = Math.max(...ys.map((v, k) => Math.abs(v - sp[k])));
    return { ys, uNoms, uSafes, cbfHits, iae, peak };
  };

  const naive = run(false);
  const os = run(true);
  const red = (100 * (naive.iae - os.iae)) / Math.max(naive.iae, 1e-9);
  return {
    source: sourceId,
    target: targetId,
    leadSamples,
    estimatedGain: Number(distGain.toFixed(4)),
    sampleSupportStd: Number(sampleSupportStd.toFixed(4)),
    safetyHi: safetyHi !== null && Number.isFinite(safetyHi) ? safetyHi : null,
    cbfInterventions: os.cbfHits,
    iaeNaive: Number(naive.iae.toFixed(3)),
    iaeControlOs: Number(os.iae.toFixed(3)),
    iaeReductionPct: Number(red.toFixed(2)),
    peakNaive: Number(naive.peak.toFixed(3)),
    peakControlOs: Number(os.peak.toFixed(3)),
    naiveY: naive.ys,
    controlOsY: os.ys,
    sp,
    uNom: os.uNoms,
    uSafe: os.uSafes,
    plainExplanation: `Feedforward from ${sourceId} (gain ${distGain.toFixed(2)}, lead ${leadSamples}) with anti-windup and Layer C shield cuts ${targetId} tracking IAE by ${red.toFixed(1)}% (${naive.iae.toFixed(2)} → ${os.iae.toFixed(2)}) with ${os.cbfHits} CBF shield interventions.`,
  };
}

export function formatUnitHandoffJson(
  analysis: UnitAnalysis,
  remediation: CounterfactualResult | null,
  sourceName: string,
  sourceSha256: string,
): string {
  return JSON.stringify(
    {
      schema: "control-os.unit-handoff.v1",
      generatedAt: new Date().toISOString(),
      authorityBoundary:
        "Read-only counterfactual replay. Plant personnel retain authority to investigate, tune, or defer.",
      source: {
        name: sourceName,
        sha256: sourceSha256,
        loopCount: analysis.loopCount,
        alignedSamples: analysis.alignedSamples,
      },
      layerA_attribution: {
        loops: analysis.loops,
        links: analysis.links,
      },
      layerB_and_C_counterfactual: remediation
        ? {
            source: remediation.source,
            target: remediation.target,
            leadSamples: remediation.leadSamples,
            estimatedGain: remediation.estimatedGain,
            sampleSupportStd: remediation.sampleSupportStd,
            safetyHi: remediation.safetyHi,
            cbfInterventions: remediation.cbfInterventions,
            iaeNaive: remediation.iaeNaive,
            iaeControlOs: remediation.iaeControlOs,
            iaeReductionPct: remediation.iaeReductionPct,
            peakNaive: remediation.peakNaive,
            peakControlOs: remediation.peakControlOs,
            plainExplanation: remediation.plainExplanation,
          }
        : null,
    },
    null,
    2,
  );
}

export function formatUnitHandoffText(
  analysis: UnitAnalysis,
  remediation: CounterfactualResult | null,
  sourceName: string,
  sourceSha256: string,
): string {
  const lines = [
    "CONTROL OS — UNIT CROSS-LOOP & COUNTERFACTUAL SHIFT HANDOFF",
    `Source: ${sourceName} (SHA-256: ${sourceSha256})`,
    `Coverage: ${analysis.loopCount} loops · ${analysis.alignedSamples} aligned samples`,
    "Authority: Read-only engineering replay; plant staff retain authority to act or defer.",
    "",
    "LAYER A — LOOP ROLES",
    ...analysis.loops.map(
      (l) => `- ${l.loop}: ${l.role} (MAE ${l.trackingMae.toFixed(3)})`,
    ),
    "",
    "LAYER A — CROSS-LOOP LINKS",
    ...(analysis.links.length
      ? analysis.links.map(
          (lk) =>
            `- ${lk.source} -> ${lk.target} [${lk.relation}, lead=${lk.leadSamples}, r=${lk.correlation.toFixed(2)}]: ${lk.recommendation}`,
        )
      : ["- None above |r| = 0.65"]),
  ];
  if (remediation) {
    lines.push(
      "",
      `LAYER B + C — COUNTERFACTUAL REPLAY (${remediation.source} -> ${remediation.target})`,
      `- Summary: ${remediation.plainExplanation}`,
      `- Sample support std(${remediation.source}): ${remediation.sampleSupportStd.toFixed(3)}`,
      `- Tracking IAE: ${remediation.iaeNaive.toFixed(2)} (reactive PI) -> ${remediation.iaeControlOs.toFixed(2)} (Control OS) [${remediation.iaeReductionPct.toFixed(1)}% reduction]`,
      `- Peak error: ${remediation.peakNaive.toFixed(3)} -> ${remediation.peakControlOs.toFixed(3)}`,
      `- Layer C safety ceiling: ${remediation.safetyHi ?? "Disabled"} · CBF interventions: ${remediation.cbfInterventions}`,
    );
  }
  return lines.join("\n");
}
