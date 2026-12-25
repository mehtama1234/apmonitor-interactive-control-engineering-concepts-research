"use client";
import { useState } from "react";
import Link from "next/link";
import { BoundaryNote, OpeningBand, StatStrip, StatusTag } from "@mehtama1234/signal-desk-ui";
import { ReadOnlyBoundaryDiagram, StartupDomainIcon } from "./ConceptGraphics";

type AreaId = "all" | "plant" | "safety" | "grid" | "fab";

type StartupArea = {
  id: Exclude<AreaId, "all">;
  badge: string;
  title: string;
  players: string;
  problem: string;
  gap: string;
  wedge: string;
  proof: string;
  patentAnchor: string;
};

const STARTUP_AREAS: StartupArea[] = [
  {
    id: "plant",
    badge: "AREA 01 · INDUSTRIAL PLANTS",
    title: "Loop Health & Plant Optimization",
    players: "Imubit (100+ controllers, $0.25/bbl claim), Seeq Intelligence (Mar 2026), Quartic.ai, BrainBox AI, AspenTech DMC3",
    problem: "Factories lose margin between planning targets and real equipment limits while senior control engineers retire.",
    gap: "Direct valve-writing AI faces long safety sign-offs; dashboard analytics stop at charts without causal physics checks.",
    wedge: "Loop Doctor: strictly read-only causal screener checking quiet logs, valve stops, and connected units with SHA-256 case trails.",
    proof: "Lab 02 cuts post-stop surge 78.7% (22.24 → 4.75); Lab 03 cuts vessel error 95.0% (10.76 → 0.53).",
    patentAnchor: "MDPI Processes (July 2025): 2015–2025 global patent shift toward blended physics + ML.",
  },
  {
    id: "safety",
    badge: "AREA 02 · RUNTIME SAFETY WALLS",
    title: "Cross-Industry Safety Limit Shields",
    players: "Ford Global Technologies (vehicle barrier patents), Schlumberger (physics + ML pump patents)",
    problem: "Aggressive optimizers and learned policies can cross hard physical walls during rare upsets.",
    gap: "Safety-barrier patents cluster in automotive obstacle avoidance; refineries, reactors, and medical pumps lack portable verifiers.",
    wedge: "Safety Limit Shield: idle-backup valve tracking, true wall-heat balancing, and active-dose risk guards.",
    proof: "Lab 04 cuts takeover 12.5s → 0.3s (0.0s breach); Lab 10 raises safe feed +35.0%; Lab 15 holds 0 min low sugar.",
    patentAnchor: "USPTO US 12,780,196 (Nov 2026), US 12,296,845 (May 2025), US 12,742,379 (Sept 2026).",
  },
  {
    id: "grid",
    badge: "AREA 03 · GRID STORAGE & POWER",
    title: "Economic Dispatch + Reserve Floors",
    players: "Fluence Mosaic (Smartstack July 2025), Tesla Autobidder, Stem PowerTrack, Habitat EVOLVE, Valo GEMS, Gridmatic",
    problem: "Grid batteries earn money by buying cheap power and selling during peak hours across wholesale markets.",
    gap: "Profit-first bidding can empty battery reserves right before a sudden generator shutdown.",
    wedge: "Economic Dispatch Twin: co-optimizes hourly price savings while locking hard physical reserve floors.",
    proof: "Lab 08 cuts cold-room power cost 10.1% ($7.75 → $6.97); Lab 13 holds 59.88 Hz (0.0 shortfall) vs 58.98 Hz blackout trip.",
    patentAnchor: "Open white space: auditable reserve-survival verification for utilities and regulators.",
  },
  {
    id: "fab",
    badge: "AREA 04 · CHIP FABS & BATCH PLANTS",
    title: "Sparse-Check Drift & Wear Tracking",
    players: "Samsung Electronics (SPIE XLI), TSMC (adaptive ML patents), ASML, CEA-LETI",
    problem: "Wafers process in seconds while physical inspection takes an hour, leaving blind gaps where chamber wear ruins yield.",
    gap: "Optical virtual checks hit R² = 0.82 in-period but drop to 0.57 on unseen chambers and fail silently after wet-cleans.",
    wedge: "Batch Drift Guardian: dual offset-and-slope tracking with automatic fallback to physical checks after chamber cleans.",
    proof: "Lab 12 cuts linear-wear lag from +0.262 to -0.001; Lab 07 keeps recipe moves 3.9× calmer.",
    patentAnchor: "SPIE XLI papers 14534-18 & 14534-21; TSMC adaptive ML patents (MDPI 2025 review).",
  },
];

const STRATEGY_SLIDES = [
  {
    n: 1,
    title: "From Blind Tuning to Safety-Shielded Physical Control",
    points: [
      "Factories, grids, chip fabs, and vehicles are shifting from hand-tuned rules to physics-guided software.",
      "Most industrial AI stalls on plant floors because it ignores six hard physical limits.",
      "Control OS starts strictly read-only — proving physical cause before anyone touches a valve.",
    ],
    note: "Frame why verifiable physical proof beats black-box automation for plant leaders and investors.",
  },
  {
    n: 2,
    title: "Three Eras of Control (2010 → 2026)",
    points: [
      "Before 2010: Fixed single-loop rules that broke when pipes fouled or flow slowed.",
      "2015–2024: Data-only models trained on quiet logs where active controllers hid true plant direction.",
      "2025–2026: Blended physics + hard runtime safety walls confirmed by MDPI July 2025 patent trends.",
    ],
    note: "Classical conservation laws did not disappear — they became the safety shield for modern software.",
  },
  {
    n: 3,
    title: "Where Real Startups Play — And Where They Stall",
    points: [
      "Plant AI (Imubit, Seeq, Quartic, AspenTech DMC3): split between high-risk direct writes and chart-only dashboards.",
      "Grid Storage (Fluence Mosaic, Tesla Autobidder, Stem, Gridmatic): focused on price arbitrage over verifiable outage reserves.",
      "Chip Fabs (Samsung, TSMC, ASML): optical estimates drop from R² = 0.82 to 0.57 on unseen chambers.",
    ],
    note: "Walk through each competitor group respectfully and pinpoint the exact structural gap.",
  },
  {
    n: 4,
    title: "Patent Landscape & Four Open White Spaces",
    points: [
      "Crowded zone: Automotive obstacle-avoidance barrier patents (Ford US 12,780,196 & US 12,296,845).",
      "Open Wedge 1 & 2: Read-only quiet-log causal screening + cross-industry idle-backup safety tracking.",
      "Open Wedge 3 & 4: Auditable grid reserve-floor proofs + post-clean virtual-check fallback gating.",
    ],
    note: "Investors look for clear IP positioning: avoid crowded car patents and own cross-industry physical verification.",
  },
  {
    n: 5,
    title: "Read-Only Land-and-Expand Go-To-Market",
    points: [
      "Day 1 (Zero Risk): Drop read-only CSV exports into Loop Doctor with zero plant-write routes.",
      "Week 2 (Signed Proof): Score before/after error drops inside a SHA-256 Plant Case record.",
      "Quarter 1 (Expansion): Add Safety Limit Shield, Economic Dispatch Twin, and Drift Guardian on the same Case Vault.",
    ],
    note: "Zero-write deployment removes months of plant security blockers and compounds site-verified case memory.",
  },
];

export function StrategyLandscapeClient() {
  const [areaFilter, setAreaFilter] = useState<AreaId>("all");
  const [slideIdx, setSlideIdx] = useState(0);

  const visibleAreas = areaFilter === "all" ? STARTUP_AREAS : STARTUP_AREAS.filter((a) => a.id === areaFilter);
  const activeSlide = STRATEGY_SLIDES[slideIdx];

  return (
    <>
      <OpeningBand
        kicker="MARKET, RESEARCH & PATENT STRATEGY · INVESTOR & CONFERENCE DECK"
        title={
          <>
            Where control engineering is headed — and the <em>open startup white spaces</em>.
          </>
        }
        dek="A plain-language, evidence-pinned survey of 2025–2026 research frontiers, real startups, granted U.S. patents, and the four defensible product wedges backed by 16 repeatable labs."
        readFirstHref="#strategy-boundary"
        tag={<StatusTag kind="reading">Evidence-pinned 2025–2026 scan</StatusTag>}
      />

      <div style={{ margin: "1.25rem 0" }}>
        <StatStrip
          label="Strategy landscape summary"
          items={[
            { label: "Startup & Industry Areas Mapped", value: "4" },
            { label: "Verified Active Companies", value: "15+" },
            { label: "Real USPTO & SPIE Anchors", value: "6" },
            { label: "Repeatable Lab Proof Points", value: "16" },
          ]}
        />
      </div>

      {/* VISUAL 1: 2x2 COMPETITIVE WHITE-SPACE POSITIONING MAP */}
      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>VISUAL 01 · COMPETITIVE WHITE-SPACE POSITIONING MAP</small>
        <h2>Why Control OS owns the top-right white space</h2>
        <p style={{ color: "var(--muted)", marginBottom: "1rem" }}>
          Competitors split into chart-only analytics (safe but shallow), legacy multivariable tools (heavy specialist upkeep), or direct valve-writing AI (long safety sign-offs). Control OS pairs zero-write trust with first-principles physical guarantees.
        </p>

        <figure className="sd-concept-fig" aria-label="2x2 Competitive White-Space Positioning Map">
          <svg viewBox="0 0 760 360" role="img" aria-label="Competitive white-space positioning chart" style={{ width: "100%", height: "auto", display: "block" }}>
            <rect x="0" y="0" width="760" height="360" rx="8" fill="var(--paper)" stroke="var(--line-strong)" />

            {/* Quadrant fills */}
            <rect x="78" y="34" width="320" height="142" fill="var(--sand)" fillOpacity="0.30" />
            <rect x="398" y="34" width="324" height="142" fill="var(--peach)" fillOpacity="0.48" stroke="var(--rust)" strokeWidth="1.6" strokeDasharray="5 3" />
            <rect x="78" y="176" width="320" height="136" fill="var(--page)" />
            <rect x="398" y="176" width="324" height="136" fill="var(--sand)" fillOpacity="0.18" />

            {/* Axes */}
            <line x1="78" y1="176" x2="722" y2="176" stroke="var(--ink)" strokeWidth="1.6" />
            <line x1="398" y1="34" x2="398" y2="312" stroke="var(--ink)" strokeWidth="1.6" />

            {/* Axis Labels */}
            <text x="398" y="22" textAnchor="middle" fill="var(--ink)" fontSize="11.5" fontWeight="700" fontFamily="var(--font-label)">
              ↑ HIGH PHYSICAL FIRST-PRINCIPLES GUARANTEES (SAFETY WALLS + CONSERVATION LAWS)
            </text>
            <text x="398" y="348" textAnchor="middle" fill="var(--muted)" fontSize="10.5" fontFamily="var(--font-label)">
              ↓ DATA-ONLY CORRELATION / BLACK-BOX FITTING
            </text>
            <text x="86" y="330" fill="var(--muted)" fontSize="10.5" fontFamily="var(--font-label)">
              ← DIRECT PLANT WRITES / HEAVY DEPLOYMENT
            </text>
            <text x="716" y="330" textAnchor="end" fill="var(--rust-dark, var(--rust))" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">
              STRICTLY READ-ONLY TRUST &amp; DAY-1 DEPLOYMENT →
            </text>

            {/* Quadrant Header Badge */}
            <text x="560" y="54" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
              OPEN WHITE SPACE
            </text>

            {/* Plot Points */}
            {/* AspenTech DMC3 */}
            <circle cx="176" cy="96" r="10" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="176" y="122" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">AspenTech DMC3</text>
            <text x="176" y="136" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Legacy plant control (slow upkeep)</text>

            {/* Ford Barrier Patents */}
            <circle cx="298" cy="78" r="9" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="298" y="102" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">Ford US 12,780,196</text>
            <text x="298" y="116" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Vehicle-only safety walls</text>

            {/* Imubit */}
            <circle cx="170" cy="236" r="10" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="170" y="262" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">Imubit</text>
            <text x="170" y="276" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Direct-write plant RL</text>

            {/* Fluence / Tesla */}
            <circle cx="304" cy="252" r="10" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="304" y="278" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">Fluence / Tesla</text>
            <text x="304" y="292" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Market price bidding</text>

            {/* Seeq / Quartic */}
            <circle cx="566" cy="238" r="10" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="566" y="264" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">Seeq / Quartic.ai</text>
            <text x="566" y="278" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Read-only analytics (no safety walls)</text>

            {/* Control OS (Hero Star in White Space) */}
            <circle cx="578" cy="106" r="16" fill="var(--rust)" stroke="var(--ink)" strokeWidth="2" />
            <circle cx="578" cy="106" r="24" fill="none" stroke="var(--rust)" strokeWidth="1.5" strokeDasharray="4 3" />
            <text x="578" y="144" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="12.5" fontWeight="700" fontFamily="var(--font-label)">
              Control OS (4 Wedges)
            </text>
            <text x="578" y="160" textAnchor="middle" fill="var(--ink)" fontSize="10" fontFamily="var(--font-body)">
              Zero-write trust + 6-limit physical proofs + SHA-256 trail
            </text>
          </svg>
        </figure>
      </section>

      {/* VISUAL 2: THREE-ERA RESEARCH & PATENT SHIFT TIMELINE */}
      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>VISUAL 02 · RESEARCH &amp; PATENT EVOLUTION (BEFORE 2010 → 2026)</small>
        <h2>How global patents shifted from fixed rules to physics + safety walls</h2>
        <figure className="sd-concept-fig" aria-label="Three-era control engineering patent and research timeline">
          <svg viewBox="0 0 760 215" role="img" aria-label="Three-era research and patent shift diagram" style={{ width: "100%", height: "auto", display: "block" }}>
            <rect x="0" y="0" width="760" height="215" rx="8" fill="var(--paper)" stroke="var(--line-strong)" />
            <line x1="76" y1="74" x2="684" y2="74" stroke="var(--ink)" strokeWidth="2.4" />

            {/* Era 1 */}
            <circle cx="140" cy="74" r="11" fill="var(--sand)" stroke="var(--ink)" strokeWidth="2" />
            <text x="140" y="48" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">ERA 1 · BEFORE 2010</text>
            <rect x="44" y="98" width="192" height="94" rx="6" fill="var(--page)" stroke="var(--line-strong)" />
            <text x="140" y="118" textAnchor="middle" fill="var(--ink)" fontSize="11.5" fontWeight="700" fontFamily="var(--font-label)">Classical Fixed Rules</text>
            <text x="140" y="138" textAnchor="middle" fill="var(--muted)" fontSize="10">Hand-tuned single loops</text>
            <text x="140" y="155" textAnchor="middle" fill="var(--muted)" fontSize="10">Fixed linear plant models</text>
            <text x="140" y="176" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="9.5" fontWeight="700">Breaks when flow slows or fouls</text>

            {/* Era 2 */}
            <circle cx="380" cy="74" r="11" fill="var(--peach)" stroke="var(--ink)" strokeWidth="2" />
            <text x="380" y="48" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">ERA 2 · 2015–2024</text>
            <rect x="284" y="98" width="192" height="94" rx="6" fill="var(--sand)" fillOpacity="0.45" stroke="var(--line-strong)" />
            <text x="380" y="118" textAnchor="middle" fill="var(--ink)" fontSize="11.5" fontWeight="700" fontFamily="var(--font-label)">Data-Only Models</text>
            <text x="380" y="138" textAnchor="middle" fill="var(--muted)" fontSize="10">Trained on quiet plant logs</text>
            <text x="380" y="155" textAnchor="middle" fill="var(--muted)" fontSize="10">Black-box optimization claims</text>
            <text x="380" y="176" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="9.5" fontWeight="700">Wrong sign (-0.40) &amp; blind drift</text>

            {/* Era 3 */}
            <circle cx="620" cy="74" r="13" fill="var(--rust)" stroke="var(--ink)" strokeWidth="2" />
            <text x="620" y="48" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">ERA 3 · 2025–2026+</text>
            <rect x="524" y="98" width="192" height="94" rx="6" fill="var(--peach)" fillOpacity="0.55" stroke="var(--rust)" strokeWidth="1.6" />
            <text x="620" y="118" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="11.5" fontWeight="700" fontFamily="var(--font-label)">Physics + Safety Walls</text>
            <text x="620" y="138" textAnchor="middle" fill="var(--ink)" fontSize="10">Read-only causal screening</text>
            <text x="620" y="155" textAnchor="middle" fill="var(--ink)" fontSize="10">Hard runtime limit guards</text>
            <text x="620" y="176" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="9.5" fontWeight="700">Verified in MDPI 2025 &amp; USPTO 2026</text>
          </svg>
        </figure>
      </section>

      {/* VISUAL 3: FOUR-AREA VERIFIED IMPACT CHART */}
      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>VISUAL 03 · MEASURED IMPACT ACROSS ALL FOUR STARTUP WEDGES</small>
        <h2>Verified computer-lab gains behind each startup wedge</h2>
        <figure className="sd-concept-fig" aria-label="Verified impact bar chart across four startup areas">
          <svg viewBox="0 0 760 230" role="img" aria-label="Verified lab impact comparison bars" style={{ width: "100%", height: "auto", display: "block" }}>
            <rect x="0" y="0" width="760" height="230" rx="8" fill="var(--paper)" stroke="var(--line-strong)" />
            {[
              { y: 38, label: "01 · Loop Doctor (Lab 02 & 03)", pct: 95, metric: "95.0% less vessel error · 78.7% less post-stop surge", accent: false },
              { y: 86, label: "02 · Safety Limit Shield (Lab 04 & 10)", pct: 97, metric: "97.6% faster takeover (12.5s → 0.3s) · +35.0% safe feed", accent: false },
              { y: 134, label: "03 · Economic Dispatch Twin (Lab 08 & 13)", pct: 82, metric: "10.1% lower power cost · 59.88 Hz outage survival (0 short)", accent: false },
              { y: 182, label: "04 · Batch Drift Guardian (Lab 12 & 07)", pct: 99, metric: "99.6% steady lag cut (+0.262 → -0.001) · 3.9× calmer moves", accent: true },
            ].map((row) => (
              <g key={row.label}>
                <text x="24" y={row.y} fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">
                  {row.label}
                </text>
                <rect x="24" y={row.y + 8} width="380" height="16" rx="4" fill="var(--page)" stroke="var(--line-strong)" />
                <rect x="24" y={row.y + 8} width={(380 * row.pct) / 100} height="16" rx="4" fill={row.accent ? "var(--rust)" : "var(--espresso, var(--ink))"} />
                <text x="418" y={row.y + 20} fill="var(--ink)" fontSize="10.5" fontFamily="var(--font-body)">
                  {row.metric}
                </text>
              </g>
            ))}
          </svg>
        </figure>
      </section>

      {/* VISUAL 4: STRICTLY READ-ONLY PLANT BOUNDARY */}
      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>VISUAL 04 · READ-ONLY DEPLOYMENT ARCHITECTURE</small>
        <h2>Why sites can test Control OS on day one without risking live valves</h2>
        <ReadOnlyBoundaryDiagram />
      </section>

      {/* INTERACTIVE 4-AREA STARTUP & PATENT EXPLORER */}
      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>STARTUP LANDSCAPE · PROBLEMS, GAPS, PATENTS &amp; UNIQUE VALUE</small>
        <h2>Inspect each startup area</h2>
        <div className="sd-filter-row" role="group" aria-label="Filter startup area" style={{ marginBottom: "1rem" }}>
          {[
            ["all", "All 4 Areas"],
            ["plant", "01 · Plant Loops"],
            ["safety", "02 · Safety Walls"],
            ["grid", "03 · Grid Storage"],
            ["fab", "04 · Chip Fabs"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`sd-btn sd-btn--sm ${areaFilter === id ? "sd-btn--primary" : "sd-btn--secondary"}`}
              onClick={() => setAreaFilter(id as AreaId)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="sd-unit-grid">
          {visibleAreas.map((area) => (
            <article key={area.id} className="sd-unit-card">
              <div className="sd-unit-card__head">
                <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                  <StartupDomainIcon area={area.id} size={28} />
                  <small>{area.badge}</small>
                </div>
                <StatusTag kind="reading">Verified 2025–2026</StatusTag>
              </div>
              <h3>{area.title}</h3>
              <p><strong>Active Players:</strong> {area.players}</p>
              <p><strong>Problem:</strong> {area.problem}</p>
              <p><strong>White Space / Gap:</strong> {area.gap}</p>
              <p><strong>Unique Value Wedge:</strong> {area.wedge}</p>
              <p><strong>Lab Proof:</strong> {area.proof}</p>
              <p style={{ fontSize: "0.85rem", color: "var(--muted)" }}><strong>Patent &amp; Research Anchor:</strong> {area.patentAnchor}</p>
            </article>
          ))}
        </div>
      </section>

      {/* INTERACTIVE EXECUTIVE DECK PREVIEW */}
      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>EXECUTIVE STRATEGY DECK · INTERACTIVE PREVIEW (SLIDE {activeSlide.n} / {STRATEGY_SLIDES.length})</small>
        <h2>{activeSlide.title}</h2>
        <ul style={{ marginTop: "0.75rem", paddingLeft: "1.25rem", lineHeight: 1.65 }}>
          {activeSlide.points.map((pt) => (
            <li key={pt} style={{ marginBottom: "0.45rem" }}>{pt}</li>
          ))}
        </ul>
        <p style={{ marginTop: "0.75rem", padding: "0.75rem", background: "var(--sand)", borderRadius: "6px", fontSize: "0.9rem" }}>
          <strong>Presenter Note:</strong> {activeSlide.note}
        </p>
        <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.9rem", flexWrap: "wrap" }}>
          <button
            type="button"
            className="sd-btn sd-btn--secondary"
            disabled={slideIdx === 0}
            onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
          >
            ← Previous Slide
          </button>
          <button
            type="button"
            className="sd-btn sd-btn--primary"
            disabled={slideIdx === STRATEGY_SLIDES.length - 1}
            onClick={() => setSlideIdx((i) => Math.min(STRATEGY_SLIDES.length - 1, i + 1))}
          >
            Next Slide →
          </button>
          <Link className="sd-btn sd-btn--quiet" href="/deck">
            Open 14-Slide Technical Keynote →
          </Link>
          <Link className="sd-btn sd-btn--quiet" href="/whitepaper">
            Read Plain-Language Whitepaper →
          </Link>
        </div>
      </section>

      <BoundaryNote id="strategy-boundary" variant="limit" title="Sources & honesty boundary">
        Company names, patent grants (US 12,780,196; US 12,296,845; US 12,742,379), SPIE XLI papers, and the July 2025 MDPI patent review were verified from public sources in December 2026. Lab metrics prove physical mechanisms in repeatable simulations and do not claim live-plant savings before a site trial.
      </BoundaryNote>
    </>
  );
}
