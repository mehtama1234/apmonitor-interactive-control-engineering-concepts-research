export type RegimeStatus =
  | "healthy_comparable"
  | "low_excitation_unidentifiable"
  | "regime_drift_hold_adaptation";

export type DriftAuditResult = {
  mahalanobisDistance: number;
  threshold: number;
  regimeStatus: RegimeStatus;
  vmGate: string;
  comparable: boolean;
  maeBaseline: number;
  maeCurrent: number;
  stdBaseline: number;
  stdCurrent: number;
  stdRatio: number;
  meanShift: number;
  sampleCountBaseline: number;
  sampleCountCurrent: number;
  plainExplanation: string;
};

type WindowSeries = {
  pv: number[];
  sp: number[];
  op?: number[];
};

function parseCsvRows(input: string): { headers: string[]; rows: string[][] } {
  const clean = input.replace(/^\uFEFF/, "").trim();
  if (!clean) throw Error("CSV input is empty.");
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) throw Error("CSV must include a header row and data rows.");
  const sep = lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
  const splitLine = (line: string) =>
    line.split(sep).map((cell) => cell.trim().replace(/^"|"$/g, ""));
  return {
    headers: splitLine(lines[0]),
    rows: lines.slice(1).map(splitLine),
  };
}

function extractWindowSeries(input: string, loopId?: string): WindowSeries {
  const { headers, rows } = parseCsvRows(input);
  const idx = (names: string[]) =>
    headers.findIndex((h) => names.includes(h.trim().toLowerCase()));
  const iLoop = idx(["loop", "tag", "loop_id"]);
  const iPv = idx(["pv", "value"]);
  const iSp = idx(["sp", "setpoint", "target"]);
  const iOp = idx(["op", "output", "mv", "command"]);
  if (iPv < 0 || iSp < 0) {
    throw Error("CSV requires pv and sp columns.");
  }

  const pv: number[] = [];
  const sp: number[] = [];
  const op: number[] = [];
  let hasOp = iOp >= 0;

  for (const row of rows) {
    if (iLoop >= 0 && loopId && row[iLoop]?.trim() !== loopId.trim()) {
      continue;
    }
    const pvVal = Number(row[iPv]?.trim().replace(",", "."));
    const spVal = Number(row[iSp]?.trim().replace(",", "."));
    if (!Number.isFinite(pvVal) || !Number.isFinite(spVal)) continue;
    pv.push(pvVal);
    sp.push(spVal);
    if (hasOp) {
      const opVal = Number(row[iOp]?.trim().replace(",", "."));
      if (Number.isFinite(opVal)) {
        op.push(opVal);
      } else {
        hasOp = false;
      }
    }
  }

  if (pv.length < 16) {
    throw Error(
      loopId
        ? `Window for loop ${loopId} has fewer than 16 valid samples.`
        : "Window has fewer than 16 valid finite samples.",
    );
  }
  return hasOp && op.length === pv.length ? { pv, sp, op } : { pv, sp };
}

function mean(arr: number[]): number {
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function std(arr: number[], m = mean(arr)): number {
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length);
}

export function auditRegimeDriftCsv(
  baselineCsv: string,
  currentCsv: string,
  loopId?: string,
): DriftAuditResult {
  const base = extractWindowSeries(baselineCsv, loopId);
  const curr = extractWindowSeries(currentCsv, loopId);

  const bErr = base.pv.map((v, i) => v - base.sp[i]);
  const cErr = curr.pv.map((v, i) => v - curr.sp[i]);
  const maeBaseline = mean(bErr.map(Math.abs));
  const maeCurrent = mean(cErr.map(Math.abs));

  const bMean = mean(base.pv);
  const cMean = mean(curr.pv);
  const stdBaseline = std(base.pv, bMean);
  const stdCurrent = std(curr.pv, cMean);
  if (stdBaseline <= 1e-8) {
    throw Error("Baseline PV has zero variation (sample_support); cannot calibrate regime envelope.");
  }

  const meanShift = cMean - bMean;
  const errShift = mean(cErr) - mean(bErr);
  const stdRatio = stdCurrent / stdBaseline;

  const zMean = Math.abs(meanShift) / Math.max(stdBaseline, 1e-6);
  const zErr =
    Math.abs(errShift) / Math.max(std(bErr), stdBaseline * 0.25, 1e-6);
  const zScale = Math.abs(Math.log(Math.max(stdRatio, 1e-3))) * 2.0;

  let zOp = 0;
  if (base.op && curr.op) {
    const opStdBase = Math.max(std(base.op), 0.5);
    zOp = Math.abs(mean(curr.op) - mean(base.op)) / opStdBase;
  }

  const mahalanobis = Math.sqrt(zMean ** 2 + zErr ** 2 + zScale ** 2 + zOp ** 2);

  let regimeStatus: RegimeStatus;
  let vmGate: string;
  let comparable: boolean;
  let plainExplanation: string;

  if (stdCurrent <= 1e-6 || stdRatio < 0.35) {
    regimeStatus = "low_excitation_unidentifiable";
    vmGate = "HOLD — insufficient current excitation (sample_support)";
    comparable = false;
    plainExplanation = `Current PV spread (${stdCurrent.toFixed(3)}) collapsed to ${stdRatio.toFixed(2)}x of baseline (${stdBaseline.toFixed(3)}). Do not re-tune or credit model gains until excitation returns.`;
  } else if (mahalanobis >= 3.0 || stdRatio > 2.0) {
    regimeStatus = "regime_drift_hold_adaptation";
    vmGate = "HOLD — regime drift detected (D >= 3.0)";
    comparable = false;
    plainExplanation = `Mahalanobis distance ${mahalanobis.toFixed(2)} exceeds 3.0 threshold (mean shift ${meanShift >= 0 ? "+" : ""}${meanShift.toFixed(2)}, spread ${stdRatio.toFixed(2)}x baseline). Gate adaptation and mark before/after comparison non-comparable.`;
  } else {
    regimeStatus = "healthy_comparable";
    vmGate = "OPEN — within baseline operating envelope";
    comparable = true;
    plainExplanation = `Current window remains within baseline envelope (D=${mahalanobis.toFixed(2)} < 3.0, MAE ${maeBaseline.toFixed(3)} → ${maeCurrent.toFixed(3)}); comparison and VM adaptation are comparable.`;
  }

  return {
    mahalanobisDistance: Number(mahalanobis.toFixed(3)),
    threshold: 3.0,
    regimeStatus,
    vmGate,
    comparable,
    maeBaseline: Number(maeBaseline.toFixed(4)),
    maeCurrent: Number(maeCurrent.toFixed(4)),
    stdBaseline: Number(stdBaseline.toFixed(4)),
    stdCurrent: Number(stdCurrent.toFixed(4)),
    stdRatio: Number(stdRatio.toFixed(3)),
    meanShift: Number(meanShift.toFixed(4)),
    sampleCountBaseline: base.pv.length,
    sampleCountCurrent: curr.pv.length,
    plainExplanation,
  };
}

export function buildShiftedRegimeExample(): {
  baselineCsv: string;
  currentCsv: string;
} {
  const baseRows = ["time,pv,sp,op"];
  const currRows = ["time,pv,sp,op"];
  for (let t = 0; t < 48; t++) {
    const bPv = 50 + 1.1 * Math.sin(0.3 * t);
    const bOp = 45 + 2.0 * Math.cos(0.3 * t);
    const cPv = 57.5 + 2.4 * Math.sin(0.3 * t);
    const cOp = 64 + 4.5 * Math.cos(0.3 * t);
    baseRows.push(`${t},${bPv.toFixed(4)},50,${bOp.toFixed(4)}`);
    currRows.push(`${t},${cPv.toFixed(4)},50,${cOp.toFixed(4)}`);
  }
  return {
    baselineCsv: baseRows.join("\n"),
    currentCsv: currRows.join("\n"),
  };
}
