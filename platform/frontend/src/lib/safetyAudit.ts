import { describeTimeAxis, formatDataRowPositions } from "./sourceScope.js";
import { parseCsv, parseFiniteCsvNumber } from "./csvParser.js";
import { maxDiagnosisSamples } from "./analysisLimits.ts";

export type SafetyShieldAuditResult = {
  safetyHi: number;
  alpha: number;
  naiveMaxPv: number;
  noResetMaxPv: number;
  controlOsMaxPv: number;
  naiveViolations: number;
  noResetViolations: number;
  controlOsViolations: number;
  noResetPeakIntegrator: number;
  controlOsPeakIntegrator: number;
  cbfInterventions: number;
  naiveY: number[];
  noResetY: number[];
  controlOsY: number[];
  sp: number[];
  uNom: number[];
  uSafe: number[];
  plainExplanation: string;
};

export function buildSurgeExampleSeries(): { pv: number[]; sp: number[] } {
  const sp: number[] = [];
  const pv: number[] = [];
  for (let t = 0; t < 60; t++) {
    sp.push(70);
    const surge =
      t >= 10 && t <= 38 ? 26.0 * Math.sin((Math.PI * (t - 10)) / 28.0) : 0;
    pv.push(Number((70 + surge).toFixed(4)));
  }
  return { pv, sp };
}

export function parseSafetyCsvWithScope(input: string): {
  pv: number[];
  sp: number[];
  inputScope: string;
} {
  const { headers, rows: dataRows } = parseCsv(input);
  const normalizedHeaders = headers.map((header) => header.toLowerCase());
  const iTime = normalizedHeaders.findIndex((h) => ["time", "timestamp", "sample"].includes(h));
  const iPv = normalizedHeaders.findIndex((h) => ["pv", "value", "pressure", "temp"].includes(h));
  const iSp = normalizedHeaders.findIndex((h) => ["sp", "setpoint", "target"].includes(h));
  if (iPv < 0 || iSp < 0) throw Error("CSV requires pv and sp columns.");
  if (dataRows.length < 20) throw Error("CSV requires a header and at least 20 samples.");

  const pv: number[] = [];
  const sp: number[] = [];
  const validRows: number[] = [];
  const excludedRowPositions: number[] = [];
  const validTimeLabels: string[] = [];
  for (const [rowIndex, line] of dataRows.entries()) {
    const pvVal = parseFiniteCsvNumber(line[iPv]);
    const spVal = parseFiniteCsvNumber(line[iSp]);
    if (pvVal !== undefined && spVal !== undefined) {
      pv.push(pvVal);
      sp.push(spVal);
      validRows.push(rowIndex + 1);
      if (iTime >= 0) {
        const label = line[iTime] ?? "";
        if (label) validTimeLabels.push(label);
      }
    } else excludedRowPositions.push(rowIndex + 1);
  }
  if (pv.length < 20) throw Error("At least 20 valid finite pv/sp samples are required.");
  if (pv.length > maxDiagnosisSamples)
    throw Error(`Safety analysis supports at most ${maxDiagnosisSamples} valid samples.`);
  const excludedRows = dataRows.length - pv.length;
  return {
    pv,
    sp,
    inputScope: `${pv.length} parsed PV/SP samples from data-row positions ${validRows[0]}–${validRows.at(-1)} of ${dataRows.length} after blank-line removal; ${excludedRows} rows without finite PV/SP were excluded (rows ${formatDataRowPositions(excludedRowPositions)}); ${describeTimeAxis(validTimeLabels, pv.length)}.`,
  };
}

export function parseSafetyCsv(input: string): { pv: number[]; sp: number[] } {
  const { pv, sp } = parseSafetyCsvWithScope(input);
  return { pv, sp };
}

export function auditSafetyShield(
  pv: number[],
  sp: number[],
  safetyHi: number,
  tau = 4.0,
  alpha = 0.5,
  uMin = 0.0,
  uMax = 100.0,
): SafetyShieldAuditResult {
  if (pv.length > maxDiagnosisSamples)
    throw Error(`Safety analysis supports at most ${maxDiagnosisSamples} aligned samples.`);
  if (pv.length < 20 || pv.length !== sp.length) {
    throw Error("Supply at least 20 aligned finite pv and sp samples.");
  }
  if (!Number.isFinite(safetyHi) || tau <= 0 || alpha <= 0 || uMin >= uMax) {
    throw Error("Invalid safetyHi, tau, alpha, or actuator bounds.");
  }
  if (safetyHi <= Math.min(...sp)) {
    throw Error("safetyHi must sit strictly above the minimum setpoint.");
  }

  const dEst = pv.map((v, i) => Math.max(0, v - sp[i]));
  const baseSp = sp[0];
  const safeMargin = safetyHi - 3.0;

  const simulate = (mode: "naive" | "no_reset_override" | "control_os") => {
    let yProd = baseSp;
    let ySafe = baseSp;
    let iProd = baseSp;
    let iSafe = baseSp;
    const ys: number[] = [];
    const uNoms: number[] = [];
    const uSafes: number[] = [];
    let cbfHits = 0;
    let peakInteg = 0;

    for (let k = 0; k < pv.length; k++) {
      const eProd = sp[k] - yProd;
      const eSafe = safeMargin - ySafe;
      const uProd = 0.9 * eProd + iProd;
      const uProdClamped = Math.max(uMin, Math.min(uMax, uProd));
      const uOvr = 2.0 * eSafe + iSafe;
      let uSel = uProdClamped;
      let intervened = false;

      if (mode === "naive") {
        iProd += (0.9 / 5.0) * eProd;
      } else if (mode === "no_reset_override") {
        uSel = Math.max(uMin, Math.min(uMax, Math.min(uProdClamped, uOvr)));
        intervened = Math.abs(uSel - uProdClamped) > 1e-6;
        iProd += (0.9 / 5.0) * eProd;
        iSafe += (2.0 / 3.0) * eSafe;
      } else {
        const slope = -1.0 / tau;
        const hEff = safetyHi - ySafe - (1.8 * dEst[k] - ySafe) / (tau * alpha);
        const margin = alpha * hEff;
        const uHi = Math.min(uMax, -margin / slope);
        const clampedHi = Math.max(uMin, uHi);
        uSel = Math.max(uMin, Math.min(uProdClamped, clampedHi));
        intervened = Math.abs(uSel - uProdClamped) > 1e-6;
        iProd += (0.9 / 5.0) * eProd + 0.6 * (uSel - uProd);
        iSafe += (2.0 / 3.0) * eSafe + 0.6 * (uSel - uOvr);
      }

      if (intervened) cbfHits += 1;
      peakInteg = Math.max(peakInteg, Math.abs(iSafe));
      yProd = yProd + (-yProd + uSel) / Math.max(tau, 1.0);
      ySafe = ySafe + (-ySafe + uSel + 1.8 * dEst[k]) / Math.max(tau, 1.0);
      ys.push(Number(ySafe.toFixed(4)));
      uNoms.push(Number(uProdClamped.toFixed(4)));
      uSafes.push(Number(uSel.toFixed(4)));
    }

    const violations = ys.filter((v) => v > safetyHi + 1e-6).length;
    const maxPv = Math.max(...ys);
    return { ys, uNoms, uSafes, cbfHits, violations, maxPv, peakInteg };
  };

  const naive = simulate("naive");
  const nors = simulate("no_reset_override");
  const os = simulate("control_os");

  return {
    safetyHi: Number(safetyHi.toFixed(4)),
    alpha: Number(alpha.toFixed(4)),
    naiveMaxPv: Number(naive.maxPv.toFixed(3)),
    noResetMaxPv: Number(nors.maxPv.toFixed(3)),
    controlOsMaxPv: Number(os.maxPv.toFixed(3)),
    naiveViolations: naive.violations,
    noResetViolations: nors.violations,
    controlOsViolations: os.violations,
    noResetPeakIntegrator: Number(nors.peakInteg.toFixed(3)),
    controlOsPeakIntegrator: Number(os.peakInteg.toFixed(3)),
    cbfInterventions: os.cbfHits,
    naiveY: naive.ys,
    noResetY: nors.ys,
    controlOsY: os.ys,
    sp: [...sp],
    uNom: os.uNoms,
    uSafe: os.uSafes,
    plainExplanation: `Layer C CBF-QP + external reset cut ceiling (${safetyHi.toFixed(1)}) violations from ${naive.violations} (naive PI, peak ${naive.maxPv.toFixed(2)}) to ${os.violations} (Control OS, peak ${os.maxPv.toFixed(2)}) with ${os.cbfHits} shield interventions and lower override integrator windup (${nors.peakInteg.toFixed(1)} → ${os.peakInteg.toFixed(1)}).`,
  };
}
