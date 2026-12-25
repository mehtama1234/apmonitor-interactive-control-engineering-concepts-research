"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import { NetworkPath } from "@mehtama1234/signal-desk-ui/industrial";
import { LabBenchmarkChart } from "./LabBenchmarkChart";
import { LimitIcon, SixLimitsMapDiagram } from "./LimitIcons";
import { UnitIsometricIllustration } from "./UnitIsometricIllustration";
import type { CourseUnit } from "../lib/courseManifest";
import type { MarkdownDeckData } from "../lib/markdownPublications";

type SlideVisualMeta = {
  visual?: "map" | "chart" | "network";
  isoSlug?: string;
  isoLimit?: string;
};

const SLIDE_VISUALS: Record<number, SlideVisualMeta> = {
  3: { visual: "map" },
  5: { isoSlug: "process-dynamics-system-identification", isoLimit: "sample_support" },
  6: { isoSlug: "biological-human-sparse-safety-control", isoLimit: "information" },
  7: { isoSlug: "override-constraint-safety-control", isoLimit: "boundary_constraint" },
  8: { isoSlug: "dead-time-slow-sensors-state-estimation", isoLimit: "feedback_or_delay" },
  9: { isoSlug: "multivariable-coupling-plantwide-control", isoLimit: "waiting_or_movement" },
  10: { isoSlug: "grid-energy-storage-dispatch-control", isoLimit: "incentive_or_proxy_gap" },
  11: { visual: "chart" },
  12: { visual: "network" },
};

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={idx}>{part.slice(2, -2)}</strong>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

export function ConferenceDeckClient({
  units,
  deck,
}: {
  units: CourseUnit[];
  deck: MarkdownDeckData;
}) {
  const [index, setIndex] = useState(0);
  const [showNotes, setShowNotes] = useState(true);
  const [showGrid, setShowGrid] = useState(false);

  const slides = deck.slides;
  const total = slides.length;
  const slide = slides[index] ?? slides[0];
  const visualMeta = SLIDE_VISUALS[slide.index] ?? {};

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        setIndex((i) => Math.min(i + 1, total - 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === "Home") {
        setIndex(0);
      } else if (e.key === "End") {
        setIndex(total - 1);
      } else if (e.key.toLowerCase() === "n") {
        setShowNotes((v) => !v);
      } else if (e.key.toLowerCase() === "g") {
        setShowGrid((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [total]);

  const headlineMetrics: Record<string, number> = {
    early_measurement_error_drop_pct: 95.04,
    valve_stop_surge_drop_pct: 78.66,
    heater_wall_balance_feed_gain_pct: 35.04,
    cold_room_power_cost_drop_pct: 10.13,
    pressure_ceiling_breach_seconds: 0.0,
    low_blood_sugar_minutes: 0.0,
  };

  return (
    <section aria-label="Control OS Conference Keynote Presentation">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
          marginBottom: "0.85rem",
        }}
      >
        <div>
          <small>
            KEYNOTE PRESENTATION · PULLED FROM <code>{deck.sourcePath}</code> · USE ← / → KEYS
          </small>
          <h1 style={{ margin: "0.15rem 0 0", fontSize: "1.45rem" }}>{slide.title}</h1>
        </div>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            className="sd-btn sd-btn--secondary sd-btn--sm"
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(i - 1, 0))}
          >
            ← Prev
          </button>
          <button
            type="button"
            className="sd-btn sd-btn--primary sd-btn--sm"
            disabled={index === total - 1}
            onClick={() => setIndex((i) => Math.min(i + 1, total - 1))}
          >
            Next →
          </button>
          <button
            type="button"
            className="sd-btn sd-btn--quiet sd-btn--sm"
            onClick={() => setShowNotes((v) => !v)}
          >
            {showNotes ? "Hide Notes (N)" : "Show Notes (N)"}
          </button>
          <button
            type="button"
            className="sd-btn sd-btn--quiet sd-btn--sm"
            onClick={() => setShowGrid((v) => !v)}
          >
            {showGrid ? "Stage View (G)" : "Overview Grid (G)"}
          </button>
          <Link className="sd-btn sd-btn--quiet sd-btn--sm" href="/whitepaper">
            Read Paper ↗
          </Link>
        </div>
      </div>

      <div
        aria-hidden="true"
        style={{
          height: "5px",
          background: "var(--line)",
          borderRadius: "4px",
          overflow: "hidden",
          marginBottom: "1rem",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${((index + 1) / total) * 100}%`,
            background: "var(--rust)",
            transition: "width 180ms ease",
          }}
        />
      </div>

      {showGrid ? (
        <div className="sd-unit-grid">
          {slides.map((s, i) => (
            <button
              key={s.index}
              type="button"
              onClick={() => {
                setIndex(i);
                setShowGrid(false);
              }}
              className="sd-unit-card"
              style={{
                textAlign: "left",
                cursor: "pointer",
                borderColor: i === index ? "var(--rust)" : undefined,
              }}
            >
              <div className="sd-unit-card__head">
                <small>KEYNOTE INSIGHT</small>
                {i === index && <StatusTag kind="public">Active</StatusTag>}
              </div>
              <h3 style={{ margin: "0.25rem 0" }}>{s.title}</h3>
              <p className="sd-unit-card__q">{s.bullets[0] ?? ""}</p>
            </button>
          ))}
        </div>
      ) : (
        <>
          <article
            className="panel"
            style={{
              minHeight: "480px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "1.75rem 2rem",
              background: "var(--paper)",
              borderColor: "var(--line-strong)",
            }}
          >
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                  {visualMeta.isoLimit && <LimitIcon limit={visualMeta.isoLimit} size={28} />}
                  <small style={{ color: "var(--rust)", fontWeight: 700, letterSpacing: "0.08em" }}>
                    FIRST-PRINCIPLES CONTROL ENGINEERING
                  </small>
                </div>
                <StatusTag kind="reading">Read-Only · Plain Language</StatusTag>
              </div>

              <h2 style={{ fontSize: "1.9rem", margin: "0.5rem 0 0.75rem", lineHeight: 1.2 }}>
                {slide.title}
              </h2>

              <ul style={{ fontSize: "1.02rem", lineHeight: 1.65, paddingLeft: "1.25rem", margin: "0 0 1rem" }}>
                {slide.bullets.map((b, bIdx) => (
                  <li key={bIdx} style={{ marginBottom: "0.45rem" }}>
                    {renderInlineBold(b)}
                  </li>
                ))}
              </ul>

              {visualMeta.visual === "map" && (
                <div style={{ marginTop: "1rem" }}>
                  <SixLimitsMapDiagram />
                </div>
              )}

              {visualMeta.isoSlug && visualMeta.isoLimit && (
                <div style={{ marginTop: "1rem" }}>
                  <UnitIsometricIllustration
                    slug={visualMeta.isoSlug}
                    title={slide.title}
                    limit={visualMeta.isoLimit}
                    compact
                  />
                </div>
              )}

              {visualMeta.visual === "chart" && (
                <div style={{ marginTop: "1rem" }}>
                  <LabBenchmarkChart
                    title="Measured Before-and-After Proof: What Physically Changes When You Respect Each Limit"
                    metrics={headlineMetrics}
                    takeaway="Every measured comparison reproduces on a standard laptop via python3 labs/run_all_labs.py --no-write."
                  />
                </div>
              )}

              {visualMeta.visual === "network" && (
                <div style={{ marginTop: "1rem" }}>
                  <NetworkPath
                    title="Read-only path from plant readings to human engineering sign-off"
                    columns={["Plant Readings (Read-Only)", "Physics Checks", "Permanent Review Log", "Human Engineer"]}
                    nodes={[
                      { id: "RO-DATA", kind: "Files & Feeds", column: 0 },
                      { id: "CHECKS", kind: "Server + Browser", column: 1 },
                      { id: "LOG", kind: "Fingerprinted Log", column: 2 },
                      { id: "HUMAN", kind: "Shift Handover", column: 3 },
                    ]}
                    links={[
                      { from: "RO-DATA", to: "CHECKS", state: "up", delay: "File fingerprint checked" },
                      { from: "CHECKS", to: "LOG", state: "up", delay: "Zero plant writes" },
                      { from: "LOG", to: "HUMAN", state: "up", delay: "Human approves" },
                    ]}
                  />
                </div>
              )}

              {slide.index === 13 && (
                <div style={{ marginTop: "1rem" }}>
                  <StatStrip
                    label="Measured physical safety boundaries"
                    items={[
                      { label: "Live Plant Write Paths", value: "0" },
                      { label: "Emergency Takeover", value: "12.5s → 0.3s" },
                      { label: "Valve-Wall Surge Cut", value: "−78.7%" },
                      { label: "Safe Furnace Feed Gain", value: "+35.0%" },
                    ]}
                  />
                </div>
              )}
            </div>

            <footer
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderTop: "1px solid var(--line)",
                paddingTop: "0.75rem",
                marginTop: "1.25rem",
                fontSize: "0.82rem",
                color: "var(--muted)",
              }}
            >
              <span>Control Engineering From First Principles · {deck.sourcePath}</span>
              <span>Read-only · Zero valve writes · {units.length > 0 ? "Verified local physics" : ""}</span>
            </footer>
          </article>

          {showNotes && slide.presenterNote && (
            <aside className="panel" style={{ marginTop: "0.85rem", background: "var(--cream)" }}>
              <small>PRESENTER NOTES · PRESS N TO TOGGLE</small>
              <p style={{ margin: "0.35rem 0 0" }}>{slide.presenterNote}</p>
            </aside>
          )}
        </>
      )}
    </section>
  );
}
