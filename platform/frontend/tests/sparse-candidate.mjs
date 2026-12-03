// Experimental first-check policy (v3). Compare against the frozen production release.
// Combines two first-principles physical signatures of actuator friction/stiction:
// 1. Periodic quadrature + slip-jump: matching PV/OP reversal period with |corr0| < 0.75 & kurt(dPV) >= 2.2
// 2. Stick-slip dwell: >= 12% of samples where |dPV| is flat (<15% of p90) while |dOP| moves (>30% of p90)
//    with |corr0| < 0.75 & kurt(dPV) >= 2.2, steady SP, and regular sampling.
export const travelCheck = "At repeated output reversals, compare selected output with independently measured actuator travel after allowing for normal travel time.";
const quantile = (sorted, fraction) => sorted[Math.floor(fraction * (sorted.length - 1))];
const sorted = values => [...values].sort((a, b) => a - b);
function limits(values) {
  const v = sorted(values);
  return [quantile(v, .1), quantile(v, .9)];
}

function crossings(values) {
  const [lo, hi] = limits(values);
  const span = hi - lo;
  if (span <= 0) return null;
  const events = [];
  let previous = 0;
  values.forEach((v, i) => {
    const side = v <= lo + .25 * span ? -1 : v >= hi - .25 * span ? 1 : 0;
    if (side && side !== previous) {
      if (previous) events.push(i);
      previous = side;
    }
  });
  if (events.length < 8 || events.length > values.length / 4) return null;
  const intervals = sorted(events.slice(1).map((v, i) => v - events[i]));
  if (quantile(intervals, .8) > 2 * quantile(intervals, .2)) return null;
  return quantile(intervals, .5);
}

function zeroLagCorr(x, y) {
  const mx = x.reduce((s, v) => s + v, 0) / x.length;
  const my = y.reduce((s, v) => s + v, 0) / y.length;
  let xy = 0, xx = 0, yy = 0;
  for (let i = 0; i < x.length; i++) {
    const dx = x[i] - mx, dy = y[i] - my;
    xy += dx * dy;
    xx += dx * dx;
    yy += dy * dy;
  }
  return xx > 0 && yy > 0 ? xy / Math.sqrt(xx * yy) : 1;
}

function diffKurtosis(values) {
  const diffs = [];
  for (let i = 1; i < values.length; i++) diffs.push(values[i] - values[i - 1]);
  const m = diffs.reduce((s, v) => s + v, 0) / diffs.length;
  const v2 = diffs.reduce((s, v) => s + (v - m) ** 2, 0) / diffs.length;
  if (v2 <= 1e-18) return 0;
  const v4 = diffs.reduce((s, v) => s + (v - m) ** 4, 0) / diffs.length;
  return v4 / (v2 * v2);
}

function stickDwellFraction(pv, op) {
  const dpv = [], dop = [];
  for (let i = 1; i < pv.length; i++) {
    dpv.push(Math.abs(pv[i] - pv[i - 1]));
    dop.push(Math.abs(op[i] - op[i - 1]));
  }
  const p90Pv = quantile(sorted(dpv), 0.9);
  const p90Op = quantile(sorted(dop), 0.9);
  if (p90Pv <= 1e-12 || p90Op <= 1e-12) return 0;
  let count = 0;
  for (let i = 0; i < dpv.length; i++) {
    if (dpv[i] < 0.15 * p90Pv && dop[i] > 0.30 * p90Op) count++;
  }
  return count / dpv.length;
}

export function candidate(csv, map, prior) {
  if (!prior.startsWith("Confirm mode history") && !prior.startsWith("The setpoint stayed steady")) return prior;
  if (csv.rows.length < 96 || !map.request || map.mode || map.quality) return prior;
  const cols = [map.timestamp, map.sp, map.pv, map.request].map(h => csv.headers.indexOf(h));
  if (cols.includes(-1)) return prior;
  const data = cols.map(col => csv.rows.map(row => {
    const raw = row[col].trim();
    return raw ? Number(raw.replace(",", ".")) : NaN;
  }));
  if (!data.every(column => column.every(Number.isFinite))) return prior;
  const [t, sp, pv, op] = data;
  const dt = sorted(t.slice(1).map((v, i) => v - t[i]));
  if (dt[0] <= 0 || dt.at(-1) > 1.25 * dt[0]) return prior;
  const [low, high] = limits(pv);
  if (high <= low || Math.max(...sp) - Math.min(...sp) > .1 * (high - low)) return prior;

  const c0 = zeroLagCorr(pv, op);
  const kurtDpv = diffKurtosis(pv);
  if (Math.abs(c0) >= 0.75 || kurtDpv < 2.2) return prior;

  const p = crossings(pv), o = crossings(op);
  const periodicStickSlip = Boolean(p && o && Math.max(p, o) <= 1.25 * Math.min(p, o));
  const dwellStickSlip = stickDwellFraction(pv, op) >= 0.12;
  if (!periodicStickSlip && !dwellStickSlip) return prior;
  return travelCheck;
}
