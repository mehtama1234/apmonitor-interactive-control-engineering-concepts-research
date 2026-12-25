"use client";
import { useMemo, useState } from "react";
import { StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";

type ScenarioId = "anti-windup" | "dead-time" | "grid-reserve" | "cstr-runaway";

function polylinePath(values: number[], minY: number, maxY: number, x0: number, x1: number, yTop: number, yBot: number) {
  const n = Math.max(values.length - 1, 1);
  const span = Math.max(maxY - minY, 1e-6);
  return values
    .map((v, i) => {
      const x = x0 + (i / n) * (x1 - x0);
      const clamped = Math.max(minY, Math.min(maxY, v));
      const y = yBot - ((clamped - minY) / span) * (yBot - yTop);
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function simulateAntiWindup(valveCeiling: number, ki: number) {
  const dt = 0.2;
  const steps = 120;
  let yNaive = 0, iNaive = 0;
  let yClamp = 0, iClamp = 0;
  const naive: number[] = [];
  const clamped: number[] = [];
  const spSeries: number[] = [];

  for (let k = 0; k < steps; k++) {
    const sp = k < 10 ? 0 : k < 65 ? 50 : 25;
    spSeries.push(sp);

    // Naive PID (unclamped integrator)
    const eN = sp - yNaive;
    iNaive += ki * eN * dt;
    const uN = Math.max(0, Math.min(valveCeiling, 1.4 * eN + iNaive));
    yNaive += dt * (-0.35 * yNaive + 0.55 * uN);
    naive.push(yNaive);

    // Clamped anti-windup PID (back-calculation)
    const eC = sp - yClamp;
    const rawC = 1.4 * eC + iClamp;
    const uC = Math.max(0, Math.min(valveCeiling, rawC));
    iClamp += (ki * eC + 0.8 * (uC - rawC)) * dt;
    yClamp += dt * (-0.35 * yClamp + 0.55 * uC);
    clamped.push(yClamp);
  }

  const naivePeak = Math.max(...naive);
  const clampPeak = Math.max(...clamped);
  return {
    naive,
    clamped,
    spSeries,
    stats: [
      { label: "Unclamped peak surge", value: `${naivePeak.toFixed(1)}` },
      { label: "Clamped peak", value: `${clampPeak.toFixed(1)}` },
      { label: "Valve ceiling", value: `${valveCeiling}%` },
      { label: "Peak reduction", value: `${Math.max(0, naivePeak - clampPeak).toFixed(1)}` },
    ],
    legendA: "Unclamped memory (piles up at stop)",
    legendB: "Clamped memory (stops at wall)",
    yMin: 0,
    yMax: 85,
    limitY: 50,
    limitLabel: "Target = 50",
  };
}

function simulateDeadTime(mismatchPct: number) {
  const steps = 120;
  const dt = 0.2;
  const trueDelaySteps = Math.round(12 * (1 + mismatchPct / 100));
  const modelDelaySteps = 12;

  const uBufS = new Array<number>(trueDelaySteps + 1).fill(0);
  const uBufModel = new Array<number>(modelDelaySteps + 1).fill(0);
  const uBufSimc = new Array<number>(trueDelaySteps + 1).fill(0);

  let ySmith = 0, yModel = 0, iSmith = 0;
  let ySimc = 0, iSimc = 0;
  const smith: number[] = [];
  const simc: number[] = [];

  for (let k = 0; k < steps; k++) {
    const sp = k < 8 ? 0 : 1.0;

    // Smith predictor using nominal modelDelaySteps
    const yModelDelayed = uBufModel[0];
    const ePred = sp - (ySmith + (yModel - yModelDelayed));
    iSmith += 0.45 * ePred * dt;
    const uS = Math.max(-2, Math.min(3, 1.35 * ePred + iSmith));
    uBufS.push(uS);
    const uDelayedS = uBufS.shift() ?? 0;
    ySmith += dt * (-0.5 * ySmith + 0.5 * uDelayedS);
    yModel += dt * (-0.5 * yModel + 0.5 * uS);
    uBufModel.push(yModel);
    uBufModel.shift();
    smith.push(ySmith);

    // Delay-safe SIMC PI
    const eM = sp - ySimc;
    iSimc += 0.14 * eM * dt;
    const uM = Math.max(-2, Math.min(3, 0.38 * eM + iSimc));
    uBufSimc.push(uM);
    const uDelayedM = uBufSimc.shift() ?? 0;
    ySimc += dt * (-0.5 * ySimc + 0.5 * uDelayedM);
    simc.push(ySimc);
  }

  const smithPeak = Math.max(...smith);
  const simcPeak = Math.max(...simc);
  return {
    naive: smith,
    clamped: simc,
    spSeries: new Array(steps).fill(1.0),
    stats: [
      { label: "Delay mismatch", value: `${mismatchPct}%` },
      { label: "Delay-predictor peak", value: smithPeak.toFixed(2) },
      { label: "Delay-safe peak", value: simcPeak.toFixed(2) },
      { label: "Predictor status", value: smithPeak > 1.35 ? "Swinging / fragile" : "Calm" },
    ],
    legendA: "Delay predictor (breaks if flow slows)",
    legendB: "Delay-safe rule (stays calm)",
    yMin: 0,
    yMax: 2.2,
    limitY: 1.0,
    limitLabel: "Target = 1.0",
  };
}

function simulateGridReserve(reservePct: number) {
  const steps = 100;
  const arbFreq: number[] = [];
  const bufFreq: number[] = [];
  const tripAt = 40;

  // Price trading-only has 0% reserve left at trip; buffered holds reservePct
  const arbHeadroom = 0;
  const bufHeadroom = reservePct / 25; // normalized to full trip mitigation at >=25%

  for (let k = 0; k < steps; k++) {
    if (k < tripAt) {
      arbFreq.push(60.0);
      bufFreq.push(60.0);
    } else {
      const t = (k - tripAt) * 0.25;
      const dropBase = Math.exp(-0.22 * t) * Math.sin(Math.min(t * 0.65, Math.PI));
      const fArb = 60.0 - 1.05 * dropBase * (1 - arbHeadroom);
      const mitigation = Math.min(0.88, bufHeadroom * 0.88);
      const fBuf = 60.0 - 1.05 * dropBase * (1 - mitigation);
      arbFreq.push(fArb);
      bufFreq.push(fBuf);
    }
  }

  const arbNadir = Math.min(...arbFreq);
  const bufNadir = Math.min(...bufFreq);
  return {
    naive: arbFreq,
    clamped: bufFreq,
    spSeries: new Array(steps).fill(59.5),
    stats: [
      { label: "Reserved SoC floor", value: `${reservePct}%` },
      { label: "Price trading-only nadir", value: `${arbNadir.toFixed(2)} Hz` },
      { label: "Buffered BESS nadir", value: `${bufNadir.toFixed(2)} Hz` },
      { label: "Under-freq relay (59.5 Hz)", value: bufNadir >= 59.5 ? "HELD SAFE" : "TRIPPED" },
    ],
    legendA: "Profit-only price trading BESS",
    legendB: `Buffered BESS (${reservePct}% reserve)`,
    yMin: 58.8,
    yMax: 60.2,
    limitY: 59.5,
    limitLabel: "Relay Trip = 59.50 Hz",
  };
}

function simulateCstr(kc: number, delaySec: number) {
  const steps = 100;
  const dt = 0.1;
  const dSteps = Math.max(1, Math.round(delaySec / dt));
  const yHistSafe: number[] = new Array(dSteps).fill(1.0);
  const yHistLow: number[] = new Array(dSteps).fill(1.0);

  let yCtrl = 1.0;
  let yLow = 1.0;
  const ctrlSeries: number[] = [];
  const lowSeries: number[] = [];

  for (let k = 0; k < steps; k++) {
    const yDelCtrl = yHistSafe[0];
    const uCtrl = Math.max(-25, Math.min(25, kc * yDelCtrl));
    yCtrl += dt * (0.5 * yCtrl - uCtrl);
    yCtrl = Math.max(-5, Math.min(50, yCtrl));
    yHistSafe.push(yCtrl);
    yHistSafe.shift();
    ctrlSeries.push(yCtrl);

    const yDelLow = yHistLow[0];
    const uLow = Math.max(-25, Math.min(25, 0.35 * yDelLow));
    yLow += dt * (0.5 * yLow - uLow);
    yLow = Math.max(-5, Math.min(50, yLow));
    yHistLow.push(yLow);
    yHistLow.shift();
    lowSeries.push(yLow);
  }

  const peakCtrl = Math.max(...ctrlSeries);
  const runaway = peakCtrl > 20;
  return {
    naive: lowSeries,
    clamped: ctrlSeries,
    spSeries: new Array(steps).fill(0),
    stats: [
      { label: "Cooling gain Kc", value: kc.toFixed(2) },
      { label: "Sensor delay θ", value: `${delaySec.toFixed(1)} s` },
      { label: "Peak temp deviation", value: `+${peakCtrl.toFixed(1)} °C` },
      { label: "Reactor state", value: runaway ? "THERMAL RUNAWAY" : "STABILIZED" },
    ],
    legendA: "Too-slow cooling (Kc=0.35)",
    legendB: `Your controller (Kc=${kc.toFixed(2)}, θ=${delaySec.toFixed(1)}s)`,
    yMin: -2,
    yMax: 52,
    limitY: 20,
    limitLabel: "Runaway threshold = +20°C",
  };
}

export function FirstPrinciplesSandbox() {
  const [scenario, setScenario] = useState<ScenarioId>("anti-windup");
  const [valveCeiling, setValveCeiling] = useState(80);
  const [ki, setKi] = useState(0.55);
  const [mismatchPct, setMismatchPct] = useState(35);
  const [reservePct, setReservePct] = useState(25);
  const [cstrKc, setCstrKc] = useState(1.5);
  const [cstrDelay, setCstrDelay] = useState(0.2);

  const sim = useMemo(() => {
    if (scenario === "anti-windup") return simulateAntiWindup(valveCeiling, ki);
    if (scenario === "dead-time") return simulateDeadTime(mismatchPct);
    if (scenario === "grid-reserve") return simulateGridReserve(reservePct);
    return simulateCstr(cstrKc, cstrDelay);
  }, [scenario, valveCeiling, ki, mismatchPct, reservePct, cstrKc, cstrDelay]);

  const pathA = polylinePath(sim.naive, sim.yMin, sim.yMax, 46, 650, 26, 178);
  const pathB = polylinePath(sim.clamped, sim.yMin, sim.yMax, 46, 650, 26, 178);
  const limitYPos = 178 - ((sim.limitY - sim.yMin) / Math.max(sim.yMax - sim.yMin, 1e-6)) * (178 - 26);

  return (
    <section className="panel" aria-label="Interactive First-Principles Physics Sandbox" style={{ marginBottom: "1.5rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
        <div>
          <small>INTERACTIVE FIRST-PRINCIPLES PLAYGROUND · LIVE IN-BROWSER PHYSICS</small>
          <h2 style={{ margin: "0.2rem 0 0" }}>Drag the physical limits and watch the mechanism respond live</h2>
        </div>
        <StatusTag kind="reading">Zero-GPU · Real-Time TS</StatusTag>
      </div>

      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", margin: "0.9rem 0" }}>
        {[
          { id: "anti-windup", label: "Valve-Wall Memory Surge" },
          { id: "dead-time", label: "Pipe Flow Slowdown Delay" },
          { id: "grid-reserve", label: "Grid Battery Outage Reserve" },
          { id: "cstr-runaway", label: "Self-Heating Reactor Runaway" },
        ].map((tab) => (
          <button
            type="button"
            key={tab.id}
            className={`sd-btn sd-btn--sm ${scenario === tab.id ? "sd-btn--primary" : "sd-btn--secondary"}`}
            onClick={() => setScenario(tab.id as ScenarioId)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: "1.25rem", flexWrap: "wrap", alignItems: "center", marginBottom: "0.9rem" }}>
        {scenario === "anti-windup" && (
          <>
            <label>
              Valve Ceiling: <strong>{valveCeiling}%</strong>{" "}
              <input type="range" min={55} max={100} step={5} value={valveCeiling} onChange={(e) => setValveCeiling(Number(e.target.value))} />
            </label>
            <label>
              Integral Gain Ki: <strong>{ki.toFixed(2)}</strong>{" "}
              <input type="range" min={0.15} max={1.0} step={0.05} value={ki} onChange={(e) => setKi(Number(e.target.value))} />
            </label>
          </>
        )}
        {scenario === "dead-time" && (
          <label>
            True Plant Delay Mismatch: <strong>{mismatchPct}%</strong>{" "}
            <input type="range" min={0} max={45} step={5} value={mismatchPct} onChange={(e) => setMismatchPct(Number(e.target.value))} />
          </label>
        )}
        {scenario === "grid-reserve" && (
          <label>
            Emergency SoC Reserve Floor: <strong>{reservePct}%</strong>{" "}
            <input type="range" min={0} max={35} step={5} value={reservePct} onChange={(e) => setReservePct(Number(e.target.value))} />
          </label>
        )}
        {scenario === "cstr-runaway" && (
          <>
            <label>
              Cooling Gain Kc: <strong>{cstrKc.toFixed(2)}</strong>{" "}
              <input type="range" min={0.3} max={2.0} step={0.05} value={cstrKc} onChange={(e) => setCstrKc(Number(e.target.value))} />
            </label>
            <label>
              Sensor Delay θ: <strong>{cstrDelay.toFixed(1)} s</strong>{" "}
              <input type="range" min={0.1} max={1.6} step={0.1} value={cstrDelay} onChange={(e) => setCstrDelay(Number(e.target.value))} />
            </label>
          </>
        )}
      </div>

      <svg
        viewBox="0 0 680 212"
        role="img"
        aria-label={`Live simulation chart for ${scenario}`}
        style={{ width: "100%", height: "212px", display: "block", marginBottom: "0.85rem" }}
      >
        <rect x="0" y="0" width="680" height="212" rx="6" fill="var(--paper)" stroke="var(--line-strong)" />
        {/* Gridlines */}
        {[40, 86, 132, 178].map((gy) => (
          <line key={gy} x1="46" y1={gy} x2="650" y2={gy} stroke="var(--sand)" strokeWidth="1" />
        ))}
        {/* Reference limit line */}
        <line x1="46" y1={limitYPos} x2="650" y2={limitYPos} stroke="var(--muted)" strokeDasharray="4 4" strokeWidth="1.4" />
        <text x="54" y={Math.max(18, limitYPos - 5)} fill="var(--muted)" fontSize="10" fontFamily="var(--font-label)">
          {sim.limitLabel}
        </text>
        {/* Axes */}
        <line x1="46" y1="22" x2="46" y2="178" stroke="var(--ink)" strokeWidth="1.5" />
        <line x1="46" y1="178" x2="650" y2="178" stroke="var(--ink)" strokeWidth="1.5" />
        {/* Curves */}
        <path d={pathA} fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeDasharray="5 4" />
        <path d={pathB} fill="none" stroke="var(--rust)" strokeWidth="3" strokeLinecap="round" />
        {/* Legend */}
        <text x="46" y="198" fill="var(--ink)" fontSize="10.5" fontFamily="var(--font-label)">
          --- {sim.legendA}
        </text>
        <text x="340" y="198" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">
          ━━ {sim.legendB}
        </text>
      </svg>

      <StatStrip label="Live simulation readouts" items={sim.stats} />
    </section>
  );
}
