import { describeTimeAxis, formatDataRowPositions } from "./sourceScope.js";
import { parseCsv, parseFiniteCsvNumber } from "./csvParser.js";

export type EconomicDispatchResult = {
  horizonHours: number;
  prices: number[];
  reserveFloor: number;
  contingencyHour: number;
  contingencyDraw: number;
  unshieldedCost: number;
  shieldedCost: number;
  reserveInsuranceCost: number;
  unshieldedMinSoc: number;
  shieldedMinSoc: number;
  unshieldedShortfall: number;
  shieldedShortfall: number;
  unshieldedTrip: boolean;
  shieldedTrip: boolean;
  socUnshielded: number[];
  socShielded: number[];
  movesUnshielded: number[];
  movesShielded: number[];
  plainExplanation: string;
};

export const EXAMPLE_TOU_TARIFF_24H = [
  25, 22, 20, 18, 18, 20, 28, 35,
  42, 48, 55, 62, 70, 85, 95, 110,
  120, 115, 90, 68, 50, 40, 32, 28,
];

function empcTariffPlan(
  prices: number[],
  soc = 0.5,
  reserve = 0.25,
  maxMove = 0.1,
  ramp = 0.05,
): number[] {
  const grid = 20;
  const start = Math.round(soc * grid);
  const floor = Math.ceil(reserve * grid - 1e-12);
  if (
    Math.abs(start / grid - soc) > 1e-8 ||
    floor < 0 ||
    floor > start ||
    start > grid ||
    ramp < 0 ||
    maxMove < 0
  ) {
    throw Error("Invalid initial SOC, reserve, or rate limits.");
  }
  const maxStep = Math.floor(maxMove * grid + 1e-9);
  const rampStep = ramp * grid + 1e-9;

  let states = new Map<string, { charge: number; prev: number; cost: number; path: number[] }>();
  states.set(`${start},0`, { charge: start, prev: 0, cost: 0, path: [] });

  for (const price of prices) {
    const next = new Map<string, { charge: number; prev: number; cost: number; path: number[] }>();
    for (const st of states.values()) {
      for (let move = -maxStep; move <= maxStep; move++) {
        const after = st.charge + move;
        if (after >= floor && after <= grid && Math.abs(move - st.prev) <= rampStep) {
          const key = `${after},${move}`;
          const candidate = st.cost + (price * move) / grid;
          const prevBest = next.get(key);
          if (!prevBest || candidate < prevBest.cost) {
            next.set(key, {
              charge: after,
              prev: move,
              cost: candidate,
              path: [...st.path, move / grid],
            });
          }
        }
      }
    }
    if (next.size === 0) throw Error("Infeasible tariff dispatch trajectory.");
    states = next;
  }

  let best: { cost: number; path: number[] } | null = null;
  for (const st of states.values()) {
    if (!best || st.cost < best.cost) {
      best = st;
    }
  }
  return best!.path;
}

export function parseTariffCsvWithScope(input: string): { prices: number[]; inputScope: string } {
  const { headers, rows: dataRows } = parseCsv(input);
  const normalizedHeaders = headers.map((header) => header.toLowerCase());
  if (dataRows.length < 4) throw Error("Tariff CSV needs a header and at least 4 hourly rows.");
  const iTime = normalizedHeaders.findIndex((h) => ["hour", "time", "timestamp", "period"].includes(h));
  const iPrice = normalizedHeaders.findIndex((h) =>
    ["price", "tariff", "rate", "usd_mwh", "cost"].includes(h),
  );
  const col = iPrice >= 0 ? iPrice : headers.length > 1 ? 1 : 0;
  const prices: number[] = [];
  const validRows: number[] = [];
  const excludedRowPositions: number[] = [];
  const validTimeLabels: string[] = [];
  for (const [rowIndex, row] of dataRows.entries()) {
    const val = parseFiniteCsvNumber(row[col]);
    if (val !== undefined) {
      prices.push(val);
      validRows.push(rowIndex + 1);
      if (iTime >= 0) {
        const label = row[iTime] ?? "";
        if (label) validTimeLabels.push(label);
      }
    } else excludedRowPositions.push(rowIndex + 1);
  }
  if (prices.length < 4 || prices.length > 72) {
    throw Error("Tariff CSV must contain between 4 and 72 finite hourly prices.");
  }
  const excludedRows = dataRows.length - prices.length;
  return {
    prices,
    inputScope: `${prices.length} ordered hourly prices from data-row positions ${validRows[0]}–${validRows.at(-1)} of ${dataRows.length} after blank-line removal; ${excludedRows} rows without a finite price were excluded (rows ${formatDataRowPositions(excludedRowPositions)}); ${describeTimeAxis(validTimeLabels, prices.length)}.`,
  };
}

export function parseTariffCsv(input: string): number[] {
  return parseTariffCsvWithScope(input).prices;
}

export function planEconomicDispatch(
  prices: number[],
  soc = 0.5,
  reserve = 0.25,
  maxMove = 0.1,
  ramp = 0.05,
  contingencyHour: number | null = null,
  contingencyDraw = 0.2,
): EconomicDispatchResult {
  if (prices.length < 4 || prices.length > 72 || !prices.every(Number.isFinite)) {
    throw Error("Supply between 4 and 72 finite hourly tariff prices.");
  }
  if (reserve < 0 || reserve > soc || soc > 1) {
    throw Error("Require 0 <= reserve <= soc <= 1.");
  }
  if (contingencyDraw < 0 || contingencyDraw > 1) {
    throw Error("contingencyDraw must be in [0, 1].");
  }

  const unshieldedMoves = empcTariffPlan(prices, soc, 0.0, maxMove, ramp);
  const shieldedMoves = empcTariffPlan(prices, soc, reserve, maxMove, ramp);

  const rollout = (moves: number[]) => {
    let s = soc;
    const traj: number[] = [];
    let cost = 0;
    for (let i = 0; i < prices.length; i++) {
      s = Number((s + moves[i]).toFixed(6));
      traj.push(Number(s.toFixed(4)));
      cost += prices[i] * moves[i];
    }
    return { traj, cost };
  };

  const unsh = rollout(unshieldedMoves);
  const sh = rollout(shieldedMoves);

  let hitHour = contingencyHour;
  if (hitHour === null) {
    let minVal = Infinity;
    hitHour = 0;
    for (let i = 0; i < unsh.traj.length; i++) {
      if (unsh.traj[i] < minVal) {
        minVal = unsh.traj[i];
        hitHour = i;
      }
    }
  }
  if (hitHour < 0 || hitHour >= prices.length) {
    throw Error("contingencyHour out of tariff horizon.");
  }

  const shortfallUnsh = Math.max(0, contingencyDraw - unsh.traj[hitHour]);
  const shortfallSh = Math.max(0, contingencyDraw - sh.traj[hitHour]);
  const tripUnsh = shortfallUnsh > 1e-6;
  const tripSh = shortfallSh > 1e-6;
  const insuranceCost = sh.cost - unsh.cost;

  return {
    horizonHours: prices.length,
    prices: prices.map((x) => Number(x.toFixed(4))),
    reserveFloor: Number(reserve.toFixed(4)),
    contingencyHour: hitHour,
    contingencyDraw: Number(contingencyDraw.toFixed(4)),
    unshieldedCost: Number(unsh.cost.toFixed(4)),
    shieldedCost: Number(sh.cost.toFixed(4)),
    reserveInsuranceCost: Number(insuranceCost.toFixed(4)),
    unshieldedMinSoc: Number(Math.min(...unsh.traj).toFixed(4)),
    shieldedMinSoc: Number(Math.min(...sh.traj).toFixed(4)),
    unshieldedShortfall: Number(shortfallUnsh.toFixed(4)),
    shieldedShortfall: Number(shortfallSh.toFixed(4)),
    unshieldedTrip: tripUnsh,
    shieldedTrip: tripSh,
    socUnshielded: unsh.traj,
    socShielded: sh.traj,
    movesUnshielded: unshieldedMoves.map((m) => Number(m.toFixed(4))),
    movesShielded: shieldedMoves.map((m) => Number(m.toFixed(4))),
    plainExplanation: `Holding a ${(reserve * 100).toFixed(0)}% Layer C reserve costs ${insuranceCost >= 0 ? "+" : ""}${insuranceCost.toFixed(2)} in tariff opportunity cost (${unsh.cost.toFixed(2)} → ${sh.cost.toFixed(2)}) and ${tripUnsh && !tripSh ? "prevents" : "reduces"} a ${(contingencyDraw * 100).toFixed(0)}% contingency shortfall at hour ${hitHour} (shortfall ${(shortfallUnsh * 100).toFixed(1)}% → ${(shortfallSh * 100).toFixed(1)}%).`,
  };
}
