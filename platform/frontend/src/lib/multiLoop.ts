function parseUnitRows(input: string): { headers: string[]; rows: string[][] } {
  const lines = input
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw Error("Supply a delimited header with unique column names and data rows.");
  }
  const delim = [";", "\t", ","].sort(
    (a, b) => lines[0].split(b).length - lines[0].split(a).length,
  )[0];
  const splitRow = (line: string) => line.split(delim).map((c) => c.trim().replace(/^"|"$/g, ""));
  return { headers: splitRow(lines[0]), rows: lines.slice(1).map(splitRow) };
}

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
  const csv = parseUnitRows(input);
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
    const pv = Number(row[iPv]?.trim().replace(",", "."));
    const sp = Number(row[iSp]?.trim().replace(",", "."));
    if (!t || !lid || !Number.isFinite(pv) || !Number.isFinite(sp)) continue;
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
  iaeNaive: number;
  iaeControlOs: number;
  iaeReductionPct: number;
  peakNaive: number;
  peakControlOs: number;
  naiveY: number[];
  controlOsY: number[];
  sp: number[];
  plainExplanation: string;
};

export function simulateFeedforwardRemediation(
  input: string,
  sourceId: string,
  targetId: string,
  leadSamples: number,
): CounterfactualResult {
  const csv = parseUnitRows(input);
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
    const pv = Number(row[iPv]?.trim().replace(",", "."));
    const sp = Number(row[iSp]?.trim().replace(",", "."));
    if (!t || !lid || !Number.isFinite(pv) || !Number.isFinite(sp)) continue;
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

  const uPv = times.map((t) => srcMap.get(t)!.pv);
  const yPv = times.map((t) => dstMap.get(t)!.pv);
  const sp = times.map((t) => dstMap.get(t)!.sp);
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
    let y = sp[0], integ = 0;
    const ys: number[] = [];
    const kc = 0.85, ti = 4.0;
    for (let k = 0; k < times.length; k++) {
      const e = sp[k] - y;
      const ff = useFf && k >= leadSamples ? -distGain * du[k - leadSamples] : 0;
      const uNom = 50 + kc * e + integ + ff;
      const uSafe = Math.max(0, Math.min(100, uNom));
      integ += (kc / ti) * e + 0.5 * (uSafe - uNom);
      y = y + (-(y - sp[k]) + (uSafe - 50) + dTrue[k]) / tau;
      ys.push(Number(y.toFixed(4)));
    }
    const iae = ys.reduce((s, v, k) => s + Math.abs(v - sp[k]), 0);
    const peak = Math.max(...ys.map((v, k) => Math.abs(v - sp[k])));
    return { ys, iae, peak };
  };

  const naive = run(false);
  const os = run(true);
  const red = (100 * (naive.iae - os.iae)) / Math.max(naive.iae, 1e-9);
  return {
    source: sourceId,
    target: targetId,
    leadSamples,
    estimatedGain: Number(distGain.toFixed(4)),
    iaeNaive: Number(naive.iae.toFixed(3)),
    iaeControlOs: Number(os.iae.toFixed(3)),
    iaeReductionPct: Number(red.toFixed(2)),
    peakNaive: Number(naive.peak.toFixed(3)),
    peakControlOs: Number(os.peak.toFixed(3)),
    naiveY: naive.ys,
    controlOsY: os.ys,
    sp,
    plainExplanation: `Feedforward from ${sourceId} (gain ${distGain.toFixed(2)}, lead ${leadSamples}) cuts ${targetId} tracking IAE by ${red.toFixed(1)}% (${naive.iae.toFixed(2)} → ${os.iae.toFixed(2)}).`,
  };
}
