"use client";
import { useState } from "react";
import { Tick } from "../lib/api";
import {
  EconomicDispatchResult,
  EXAMPLE_TOU_TARIFF_24H,
  parseTariffCsv,
  planEconomicDispatch,
} from "../lib/economicDispatch";

function DispatchChart({ res }: { res: EconomicDispatchResult }) {
  const w = 640;
  const h = 190;
  const n = res.horizonHours;
  const x = (i: number) => 44 + (i / Math.max(n - 1, 1)) * (w - 60);
  const y = (soc: number) => h - 26 - soc * (h - 44);
  const pathOf = (arr: number[]) =>
    arr.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label="Arbitrage-only vs Layer C shielded state-of-charge trajectory"
      style={{ width: "100%", maxWidth: "680px", display: "block", marginTop: "0.75rem" }}
    >
      <rect x="44" y="18" width={w - 60} height={h - 44} fill="#0e1b1e" stroke="#2c4449" />
      <line
        x1="44"
        x2={w - 16}
        y1={y(res.reserveFloor)}
        y2={y(res.reserveFloor)}
        stroke="#e86f68"
        strokeDasharray="5 4"
        strokeWidth="1.5"
      />
      <text x="50" y={Math.max(30, y(res.reserveFloor) - 4)} fill="#e86f68" fontSize="10">
        Layer C reserve floor ({(res.reserveFloor * 100).toFixed(0)}%)
      </text>
      <line
        x1={x(res.contingencyHour)}
        x2={x(res.contingencyHour)}
        y1="18"
        y2={h - 26}
        stroke="#f2bd91"
        strokeDasharray="3 3"
        strokeWidth="1.2"
      />
      <text x={Math.min(w - 135, x(res.contingencyHour) + 4)} y="30" fill="#f2bd91" fontSize="10">
        Trip hr {res.contingencyHour} (-{(res.contingencyDraw * 100).toFixed(0)}%)
      </text>
      <polyline points={pathOf(res.socUnshielded)} fill="none" stroke="#eda780" strokeWidth="1.8" />
      <polyline points={pathOf(res.socShielded)} fill="none" stroke="#5ce4bf" strokeWidth="2.0" />
      <text x="48" y={h - 6} fill="#92a9ad" fontSize="10">
        Amber: Arbitrage-Only (0% reserve) · Teal: Control OS (Layer B eMPC + Layer C reserve)
      </text>
      <text x="4" y="24" fill="#92a9ad" fontSize="10">
        100%
      </text>
      <text x="12" y={h - 26} fill="#92a9ad" fontSize="10">
        0%
      </text>
    </svg>
  );
}

export function EconomicTwinView({
  frame,
  inject,
}: {
  frame?: Tick;
  inject: (s: string) => void;
}) {
  const [prices, setPrices] = useState<number[]>(EXAMPLE_TOU_TARIFF_24H);
  const [sourceLabel, setSourceLabel] = useState("24h Industrial TOU Tariff (Default)");
  const [reserve, setReserve] = useState(0.25);
  const [draw, setDraw] = useState(0.2);
  const [error, setError] = useState("");
  const [result, setResult] = useState<EconomicDispatchResult | null>(() =>
    planEconomicDispatch(EXAMPLE_TOU_TARIFF_24H, 0.5, 0.25, 0.1, 0.05, null, 0.2),
  );

  function recompute(nextPrices: number[], nextReserve: number, nextDraw: number) {
    try {
      setError("");
      setResult(
        planEconomicDispatch(nextPrices, 0.5, nextReserve, 0.1, 0.05, null, nextDraw),
      );
    } catch (e) {
      setResult(null);
      setError(String(e instanceof Error ? e.message : e));
    }
  }

  return (
    <section className="panel">
      <small>CONTINGENCY SIMULATOR &amp; ECONOMIC TWIN</small>
      <h2>Dispatch &amp; reserve</h2>
      <p>
        Generator trip draws on stored energy. A delay shift changes the model
        delay by 35%.
      </p>
      <div className="chips">
        <button disabled={!frame} onClick={() => inject("generator_trip")}>
          Simulate generator trip (live)
        </button>
        <button disabled={!frame} onClick={() => inject("delay_shift")}>
          Simulate delay shift (live)
        </button>
      </div>
      <p>
        {frame
          ? "Active fault · " + frame.state.fault
          : "Connect the backend to inject a live contingency."}
      </p>

      <div style={{ marginTop: "1rem", borderTop: "1px solid #2c4449", paddingTop: "0.75rem" }}>
        <small>OFFLINE TARIFF PLANNER · LAYER B ECONOMIC MPC VS. LAYER C RESERVE</small>
        <h3>{sourceLabel}</h3>
        <div style={{ display: "flex", gap: "0.9rem", flexWrap: "wrap", alignItems: "center" }}>
          <label>
            Upload tariff CSV (<code>hour,price</code>){" "}
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  void f.text().then((txt) => {
                    try {
                      const parsed = parseTariffCsv(txt);
                      setPrices(parsed);
                      setSourceLabel(f.name);
                      recompute(parsed, reserve, draw);
                    } catch (err) {
                      setError(String(err instanceof Error ? err.message : err));
                    }
                  });
                }
                e.target.value = "";
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setPrices(EXAMPLE_TOU_TARIFF_24H);
              setSourceLabel("24h Industrial TOU Tariff (Default)");
              recompute(EXAMPLE_TOU_TARIFF_24H, reserve, draw);
            }}
          >
            Reset 24h TOU tariff
          </button>
          <label>
            Layer C reserve ({(reserve * 100).toFixed(0)}%):{" "}
            <input
              type="range"
              min="0"
              max="0.45"
              step="0.05"
              value={reserve}
              onChange={(e) => {
                const v = Number(e.target.value);
                setReserve(v);
                recompute(prices, v, draw);
              }}
            />
          </label>
          <label>
            Contingency draw ({(draw * 100).toFixed(0)}%):{" "}
            <input
              type="range"
              min="0.05"
              max="0.35"
              step="0.05"
              value={draw}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDraw(v);
                recompute(prices, reserve, v);
              }}
            />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        {result && (
          <div style={{ marginTop: "0.75rem" }}>
            <p>{result.plainExplanation}</p>
            <div className="chips">
              <span>
                Arbitrage-Only · {result.unshieldedTrip ? "TRIP (Shortfall)" : "Survived"}
              </span>
              <span>
                Control OS · {result.shieldedTrip ? "TRIP (Raise reserve)" : "Survived (0% shortfall)"}
              </span>
              <span>Reserve insurance · {result.reserveInsuranceCost.toFixed(2)}</span>
              <span>Min SOC · {(result.shieldedMinSoc * 100).toFixed(0)}%</span>
            </div>
            <DispatchChart res={result} />
          </div>
        )}
      </div>
    </section>
  );
}
