import { describeTimeAxis, formatDataRowPositions } from "./sourceScope.js";
import { parseCsv, parseFiniteCsvNumber } from "./csvParser.js";
import { maxDiagnosisSamples } from "./analysisLimits.ts";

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
  inputScope: string;
};

function extractWindowSeries(input: string, loopId?: string): WindowSeries {
  const { headers, rows } = parseCsv(input);
  const idx = (names: string[]) =>
    headers.findIndex((h) => {
      const normalized = h.trim().toLowerCase();
      return names.includes(normalized) || names.some((name) => normalized.endsWith("." + name));
    });
  const iTime = idx(["time", "timestamp", "sample", "hour"]);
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
  const validRows: number[] = [];
  const excludedRowPositions: number[] = [];
  const validTimeLabels: string[] = [];
  let consideredRows = 0;
  const loopFilterApplied = iLoop >= 0 && Boolean(loopId?.trim());
  let hasOp = iOp >= 0;

  for (const [rowIndex, row] of rows.entries()) {
    if (loopFilterApplied && row[iLoop]?.trim() !== loopId!.trim()) {
      excludedRowPositions.push(rowIndex + 1);
      continue;
    }
    consideredRows += 1;
    const pvVal = parseFiniteCsvNumber(row[iPv]);
    const spVal = parseFiniteCsvNumber(row[iSp]);
    if (pvVal === undefined || spVal === undefined) {
      excludedRowPositions.push(rowIndex + 1);
      continue;
    }
    pv.push(pvVal);
    sp.push(spVal);
    validRows.push(rowIndex + 1);
    if (iTime >= 0) {
      const label = row[iTime]?.trim() ?? "";
      if (label) validTimeLabels.push(label);
    }
    if (hasOp) {
      const opVal = parseFiniteCsvNumber(row[iOp]);
      if (opVal !== undefined) {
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
  if (pv.length > maxDiagnosisSamples)
    throw Error(`Drift audit supports at most ${maxDiagnosisSamples} valid samples per window.`);
  const excludedRows = consideredRows - pv.length;
  const otherLoopRows = rows.length - consideredRows;
  const loopScope = loopFilterApplied
    ? ` for loop ${loopId!.trim()}; ${otherLoopRows} rows from other loops skipped`
    : loopId?.trim() ? `; requested loop filter ${loopId.trim()} was not applied because the CSV has no loop column` : "";
  const inputScope = `${pv.length} valid samples from data-row positions ${validRows[0]}–${validRows.at(-1)} of ${rows.length} after blank-line removal${loopScope}; ${excludedRows} selected rows without finite PV/SP excluded; ${describeTimeAxis(validTimeLabels, pv.length)}; excluded data-row positions ${formatDataRowPositions(excludedRowPositions)}.`;
  return hasOp && op.length === pv.length ? { pv, sp, op, inputScope } : { pv, sp, inputScope };
}

export function driftInputScopeFromCsv(baselineCsv: string, currentCsv: string, loopId?: string): string {
  const baseline = extractWindowSeries(baselineCsv, loopId);
  const current = extractWindowSeries(currentCsv, loopId);
  return `Baseline · ${baseline.inputScope} Current · ${current.inputScope}`;
}

export function driftAuditPayloadFromCsv(
  baselineCsv: string,
  currentCsv: string,
  loopId?: string,
): {
  baseline_pv: number[];
  baseline_sp: number[];
  current_pv: number[];
  current_sp: number[];
  baseline_op?: number[];
  current_op?: number[];
} {
  const baseline = extractWindowSeries(baselineCsv, loopId);
  const current = extractWindowSeries(currentCsv, loopId);
  return {
    baseline_pv: baseline.pv,
    baseline_sp: baseline.sp,
    current_pv: current.pv,
    current_sp: current.sp,
    ...(baseline.op && current.op ? { baseline_op: baseline.op, current_op: current.op } : {}),
  };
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
