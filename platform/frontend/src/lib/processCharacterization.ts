import { maxDiagnosisSamples } from "./analysisLimits.ts";
import { parseCsv, parseFiniteCsvNumber } from "./csvParser.js";

export const LPM_CLASSIFICATIONS = [
  "manual_mode",
  "saturated",
  "valve_stiction",
  "disturbance_coupled",
  "oscillating_tuning",
  "healthy",
] as const;

export type LpmClassification = (typeof LPM_CLASSIFICATIONS)[number];

export const EXCITATION_CLASSIFICATIONS = [
  "persistently_exciting",
  "possible_closed_loop_confounding",
] as const;

export type ExcitationClassification = (typeof EXCITATION_CLASSIFICATIONS)[number];

export type ExcitationResult = {
  sampleSupport: boolean;
  rank: number;
  correlation: number;
  classification: ExcitationClassification;
};

export type LpmInput = {
  u: number[];
  y: number[];
  manual?: boolean;
  uMin?: number;
  uMax?: number;
  disturbance?: number[];
};

export type ParsedCharacterizationPairs = {
  u: number[];
  y: number[];
  sourceFormat: "csv" | "pairs";
  sampleCount: number;
  skippedRows: number;
};

function mean(values: number[]): number {
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum / values.length;
}

function std(values: number[], avg = mean(values)): number {
  let sumSq = 0;
  for (let i = 0; i < values.length; i++) {
    const d = values[i] - avg;
    sumSq += d * d;
  }
  return Math.sqrt(sumSq / values.length);
}

function ptp(values: number[]): number {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < values.length; i++) {
    if (values[i] < lo) lo = values[i];
    if (values[i] > hi) hi = values[i];
  }
  return hi - lo;
}

function pearsonCorrelation(a: number[], b: number[]): number {
  const meanA = mean(a);
  const meanB = mean(b);
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < a.length; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const denom = Math.sqrt(denA * denB);
  if (denom <= 0) return 0;
  return Math.max(-1, Math.min(1, num / denom));
}

/** One-sided Jacobi SVD singular values for an m x 3 matrix stored as 3 columns. */
function singularValues3Cols(cols: [number[], number[], number[]]): [number, number, number] {
  const c: [number[], number[], number[]] = [
    cols[0].slice(),
    cols[1].slice(),
    cols[2].slice(),
  ];
  const m = c[0].length;
  const pairs: [number, number][] = [
    [0, 1],
    [0, 2],
    [1, 2],
  ];

  for (let sweep = 0; sweep < 20; sweep++) {
    let converged = true;
    for (const [p, q] of pairs) {
      let app = 0;
      let aqq = 0;
      let apq = 0;
      for (let i = 0; i < m; i++) {
        const vp = c[p][i];
        const vq = c[q][i];
        app += vp * vp;
        aqq += vq * vq;
        apq += vp * vq;
      }
      if (Math.abs(apq) <= 1e-15 * Math.sqrt(app * aqq)) continue;
      converged = false;
      const tau = (aqq - app) / (2 * apq);
      const t =
        tau >= 0
          ? 1 / (tau + Math.sqrt(1 + tau * tau))
          : -1 / (-tau + Math.sqrt(1 + tau * tau));
      const cos = 1 / Math.sqrt(1 + t * t);
      const sin = t * cos;
      for (let i = 0; i < m; i++) {
        const vp = c[p][i];
        const vq = c[q][i];
        c[p][i] = cos * vp - sin * vq;
        c[q][i] = sin * vp + cos * vq;
      }
    }
    if (converged) break;
  }

  const norms = c.map((col) => {
    let s = 0;
    for (let i = 0; i < m; i++) s += col[i] * col[i];
    return Math.sqrt(s);
  });
  norms.sort((a, b) => b - a);
  return [norms[0], norms[1], norms[2]];
}

export function screenExcitation(uSeries: number[], ySeries: number[]): ExcitationResult {
  if (
    !Array.isArray(uSeries) ||
    !Array.isArray(ySeries) ||
    uSeries.length !== ySeries.length ||
    uSeries.length < 8 ||
    uSeries.length > maxDiagnosisSamples ||
    uSeries.some((v) => !Number.isFinite(v)) ||
    ySeries.some((v) => !Number.isFinite(v))
  ) {
    throw Error("Supply at least eight aligned finite input and output samples");
  }

  const uMean = mean(uSeries);
  const centered = uSeries.map((v) => v - uMean);
  const rows = centered.length - 2;
  const col0: number[] = new Array(rows);
  const col1: number[] = new Array(rows);
  const col2: number[] = new Array(rows);
  for (let i = 0; i < rows; i++) {
    col0[i] = centered[i];
    col1[i] = centered[i + 1];
    col2[i] = centered[i + 2];
  }

  const singular = singularValues3Cols([col0, col1, col2]);
  const threshold = Math.max(1e-8, singular[0] * 0.01);
  const rank = singular.filter((s) => s > threshold).length;

  const uStd = std(uSeries, uMean);
  const yStd = std(ySeries);
  const corr = Math.min(uStd, yStd) > 1e-10 ? pearsonCorrelation(uSeries, ySeries) : 0;
  const supported = rank === 3 && Math.abs(corr) < 0.995;

  return {
    sampleSupport: supported,
    rank,
    correlation: corr,
    classification: supported
      ? "persistently_exciting"
      : "possible_closed_loop_confounding",
  };
}

export function diagnoseLpm(input: LpmInput): LpmClassification {
  const { u, y, manual = false, uMin = 0, uMax = 100, disturbance } = input;
  if (
    !Array.isArray(u) ||
    !Array.isArray(y) ||
    u.length !== y.length ||
    u.length < 8 ||
    u.length > maxDiagnosisSamples ||
    u.some((v) => !Number.isFinite(v)) ||
    y.some((v) => !Number.isFinite(v))
  ) {
    throw Error("Supply at least eight paired loop samples");
  }
  if (!Number.isFinite(uMin) || !Number.isFinite(uMax) || uMax <= uMin) {
    throw Error("u_max must exceed u_min");
  }
  if (disturbance !== undefined) {
    if (
      !Array.isArray(disturbance) ||
      disturbance.length !== y.length ||
      disturbance.some((v) => !Number.isFinite(v))
    ) {
      throw Error("Disturbance length must match y");
    }
  }
  if (manual) return "manual_mode";

  let satCount = 0;
  for (let i = 0; i < u.length; i++) {
    if (u[i] <= uMin || u[i] >= uMax) satCount += 1;
  }
  if (satCount / u.length > 0.35) return "saturated";

  if (ptp(u) > 0 && ptp(y) > 0) {
    let flatSteps = 0;
    for (let i = 1; i < y.length; i++) {
      if (Math.abs(y[i] - y[i - 1]) < 1e-8) flatSteps += 1;
    }
    if (flatSteps / (y.length - 1) > 0.5) return "valve_stiction";
  }

  if (disturbance !== undefined) {
    if (std(disturbance) > 0 && std(y) > 0 && Math.abs(pearsonCorrelation(disturbance, y)) > 0.8) {
      return "disturbance_coupled";
    }
  }

  const yMean = mean(y);
  let crossings = 0;
  for (let i = 1; i < y.length; i++) {
    const prevNeg = y[i - 1] - yMean < 0;
    const currNeg = y[i] - yMean < 0;
    if (prevNeg !== currNeg) crossings += 1;
  }
  if (crossings >= 6) return "oscillating_tuning";

  return "healthy";
}

function parseFiniteCell(raw: string | undefined): number {
  if (raw === undefined) return NaN;
  const cleaned = raw.trim().replace(/^"|"$/g, "").replace(",", ".");
  if (!cleaned) return NaN;
  return Number(cleaned);
}

/** Parse either a headered loop CSV (op/u + pv/y columns) or pasted `u, y` numeric pairs. */
export function parseCharacterizationInput(text: string): ParsedCharacterizationPairs {
  const trimmed = text.replace(/^\uFEFF/, "").trim();
  if (!trimmed) throw Error("Enter at least eight paired controller-output and process-value samples.");
  const firstLine = trimmed.split(/\r?\n/, 1)[0] ?? "";
  const hasHeaderLetters = /[a-zA-Z]/.test(firstLine);

  if (hasHeaderLetters) {
    const parsed = parseCsv(trimmed);
    const headers = parsed.headers.map((h: string) => h.trim().toLowerCase());
    const iU = headers.findIndex((h: string) =>
      ["op", "u", "output", "mv", "command", "co", "request", "controller_output"].includes(h),
    );
    const iY = headers.findIndex((h: string) =>
      ["pv", "y", "value", "process_value", "measurement"].includes(h),
    );
    if (iU < 0 || iY < 0) {
      throw Error("CSV requires controller output (op/u/mv) and process value (pv/y) columns.");
    }
    const u: number[] = [];
    const y: number[] = [];
    let skippedRows = 0;
    for (const row of parsed.rows) {
      const uVal = parseFiniteCsvNumber(row[iU]);
      const yVal = parseFiniteCsvNumber(row[iY]);
      if (uVal !== undefined && yVal !== undefined && Number.isFinite(uVal) && Number.isFinite(yVal)) {
        u.push(uVal);
        y.push(yVal);
      } else {
        skippedRows += 1;
      }
    }
    if (u.length < 8) {
      throw Error("CSV must contain at least eight valid finite output/process pairs.");
    }
    if (u.length > maxDiagnosisSamples) {
      throw Error(`Use at most ${maxDiagnosisSamples.toLocaleString()} paired samples per request.`);
    }
    return { u, y, sourceFormat: "csv", sampleCount: u.length, skippedRows };
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const rows = lines.map((line) => line.split(/[\s,;]+/).map(Number));
  if (rows.length < 8 || rows.some((row) => row.length !== 2 || row.some((v) => !Number.isFinite(v)))) {
    throw Error("Enter at least eight rows with two finite numbers: controller output, process value.");
  }
  if (rows.length > maxDiagnosisSamples) {
    throw Error(`Use at most ${maxDiagnosisSamples.toLocaleString()} paired samples per request.`);
  }
  return {
    u: rows.map((row) => row[0]),
    y: rows.map((row) => row[1]),
    sourceFormat: "pairs",
    sampleCount: rows.length,
    skippedRows: 0,
  };
}
