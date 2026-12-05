import { readFileSync } from "node:fs";
import { auditRegimeDriftCsv } from "../src/lib/driftAudit.ts";
import { planEconomicDispatch } from "../src/lib/economicDispatch.ts";
import { auditSafetyShield } from "../src/lib/safetyAudit.ts";
import { analyzeUnitCsv, simulateFeedforwardRemediation } from "../src/lib/multiLoop.ts";
import { relativeGainArray2x2 } from "../src/lib/rga.ts";

const rowsCsv = (header, rows) => [header, ...rows].join("\n");
const windowCsv = (pv, sp, op) => rowsCsv(
  op ? "time,pv,sp,op" : "time,pv,sp",
  pv.map((value, index) => op
    ? `${index},${value},${sp[index]},${op[index]}`
    : `${index},${value},${sp[index]}`),
);
const unitCsv = (loops) => {
  const ids = Object.keys(loops).sort();
  const count = loops[ids[0]].pv.length;
  const rows = [];
  for (let index = 0; index < count; index += 1)
    for (const id of ids) rows.push(`${index},${id},${loops[id].pv[index]},${loops[id].sp[index]}`);
  return rowsCsv("time,loop,pv,sp", rows);
};

const cases = JSON.parse(readFileSync(0, "utf8")).cases;
const results = cases.map((item) => {
  const baseline = windowCsv(item.drift.baselinePv, item.drift.baselineSp, item.drift.baselineOp);
  const current = windowCsv(item.drift.currentPv, item.drift.currentSp, item.drift.currentOp);
  const loopsCsv = unitCsv(item.crossLoop.loops);
  const ids = Object.keys(item.crossLoop.loops).sort();
  const counterfactualCsv = unitCsv({
    [item.counterfactual.source]: { pv: item.counterfactual.upstreamPv, sp: item.counterfactual.upstreamSp },
    [item.counterfactual.target]: { pv: item.counterfactual.downstreamPv, sp: item.counterfactual.downstreamSp },
  });
  const counterfactual = simulateFeedforwardRemediation(
    counterfactualCsv,
    item.counterfactual.source,
    item.counterfactual.target,
    item.counterfactual.leadSamples,
    item.counterfactual.safetyHi,
  );
  const crossLoop = analyzeUnitCsv(loopsCsv, item.crossLoop.maxLag);
  return {
    safety: auditSafetyShield(item.safety.pv, item.safety.sp, item.safety.safetyHi,
      item.safety.tau, item.safety.alpha, item.safety.uMin, item.safety.uMax),
    economic: planEconomicDispatch(item.economic.prices, item.economic.soc, item.economic.reserve,
      item.economic.maxMove, item.economic.ramp, item.economic.contingencyHour, item.economic.contingencyDraw),
    drift: auditRegimeDriftCsv(baseline, current),
    crossLoop: { links: crossLoop.links },
    counterfactual,
    rga: relativeGainArray2x2(item.rga),
    metadata: { expectedLoopCount: ids.length },
  };
});
process.stdout.write(JSON.stringify(results));
