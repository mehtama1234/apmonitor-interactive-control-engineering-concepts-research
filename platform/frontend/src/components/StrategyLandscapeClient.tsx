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
    badge: "INDUSTRIAL PLANTS",
    title: "Loop Health & Plant Optimization",
    players: "Imubit (100+ controllers, $0.25/bbl claim), Seeq Intelligence (Mar 2026), Quartic.ai, BrainBox AI, AspenTech DMC3",
    problem: "Factories lose margin between planning targets and real equipment limits while senior control engineers retire.",
    gap: "Direct valve-writing AI faces long safety sign-offs; dashboard analytics stop at charts without causal physics checks.",
    wedge: "Loop Doctor: strictly read-only causal screener checking quiet logs, valve stops, and connected units with signed case trails.",
    proof: "Cuts post-stop surge by 78.7% (22.24 → 4.75) and cuts vessel error by 95.0% (10.76 → 0.53).",
    patentAnchor: "MDPI Processes (July 2025): 2015–2025 global patent shift toward blended physics + ML.",
  },
  {
    id: "safety",
    badge: "RUNTIME SAFETY WALLS",
    title: "Cross-Industry Safety Limit Shields",
    players: "Ford Global Technologies (vehicle barrier patents), Schlumberger (physics + ML pump patents)",
    problem: "Aggressive optimizers and learned policies can cross hard physical walls during rare upsets.",
    gap: "Safety-barrier patents cluster in automotive obstacle avoidance; refineries, reactors, and medical pumps lack portable verifiers.",
    wedge: "Safety Limit Shield: idle-backup valve tracking, true wall-heat balancing, and active-dose risk guards.",
    proof: "Cuts emergency takeover from 12.5s to 0.3s (0.0s breach), raises safe furnace feed +35.0%, and holds 0 min low blood sugar.",
    patentAnchor: "USPTO US 12,780,196 (Nov 2026), US 12,296,845 (May 2025), US 12,742,379 (Sept 2026).",
  },
  {
    id: "grid",
    badge: "GRID STORAGE & POWER",
    title: "Economic Dispatch + Reserve Floors",
    players: "Fluence Mosaic (Smartstack July 2025), Tesla Autobidder, Stem PowerTrack, Habitat EVOLVE, Valo GEMS, Gridmatic",
    problem: "Grid batteries earn money by buying cheap power and selling during peak hours across wholesale markets.",
    gap: "Profit-first bidding can empty battery reserves right before a sudden generator shutdown.",
    wedge: "Economic Dispatch Twin: co-optimizes hourly price savings while locking hard physical reserve floors.",
    proof: "Cuts cold-room power cost 10.1% ($7.75 → $6.97) and holds 59.88 Hz (0.0 shortfall) vs a 58.98 Hz blackout trip.",
    patentAnchor: "Open white space: auditable reserve-survival verification for utilities and regulators.",
  },
  {
    id: "fab",
    badge: "CHIP FABS & BATCH PLANTS",
    title: "Sparse-Check Drift & Wear Tracking",
    players: "Samsung Electronics (SPIE XLI), TSMC (adaptive ML patents), ASML, CEA-LETI",
    problem: "Wafers process in seconds while physical inspection takes an hour, leaving blind gaps where chamber wear ruins yield.",
    gap: "Optical virtual checks hit R² = 0.82 in-period but drop to 0.57 on unseen chambers and fail silently after wet-cleans.",
    wedge: "Batch Drift Guardian: dual offset-and-slope tracking with automatic fallback to physical checks after chamber cleans.",
    proof: "Cuts steady wear lag from +0.262 to -0.001 while keeping recipe moves 3.9× calmer.",
    patentAnchor: "SPIE XLI papers 14534-18 & 14534-21; TSMC adaptive ML patents (MDPI 2025 review).",
  },
];

const STRATEGY_SLIDES = [
  {
    n: 1,
    title: "Industrial Control Is Shifting From Blind Hand-Tuning to Safety-Shielded Physical Software",
    points: [
      "Factories, power grids, chip fabs, and vehicles are replacing rigid hand-tuned rules with physics-guided software.",
      "Most industrial AI stalls on plant floors because it ignores six hard physical limits.",
      "Control OS starts strictly read-only — proving physical cause before anyone touches a live valve.",
    ],
    note: "Open by framing why physical industries need verifiable decision support before handing live valves to autonomous software.",
  },
  {
    n: 2,
    title: "Global Patents Shifted From Fixed Classical Rules to Blended Physics and Safety Walls (2010 → 2026)",
    points: [
      "Before 2010: Hand-tuned single loops and linear models broke whenever equipment fouled or flow slowed.",
      "2015–2024: Data-only models trained on quiet logs missed that active controllers hide how a machine moves on its own.",
      "2025–2026: Global patent filings (MDPI July 2025 review) now pair physical laws with runtime safety walls.",
    ],
    note: "Classical conservation laws did not disappear — they became the safety shield that makes modern software deployable.",
  },
  {
    n: 3,
    title: "Six Physical Limits Explain Why Industrial AI Breaks Across Every Sector",
    points: [
      "Missing test movement and missing or late readings blind data-only models.",
      "Hard physical stops and waiting or travel time break naive controllers during upsets.",
      "Two moves pulling together and wrong short-term goals turn small bumps into plantwide trips or blackouts.",
    ],
    note: "Every startup problem across refineries, power grids, chip fabs, and vehicles maps back to these six physical bottlenecks.",
  },
  {
    n: 4,
    title: "Plant AI Splits Between Risky Valve Writes and Chart-Only Tools, Leaving Read-Only Causal Screening Wide Open",
    points: [
      "Active players: Imubit (100+ deployed controllers, $0.25/bbl margin claims), Seeq Intelligence (March 2026), Quartic.ai, BrainBox AI, and AspenTech DMC3.",
      "Where they stall: Direct valve-writing tools face long safety sign-offs, while dashboard tools stop at charts without causal checks.",
      "Our wedge (Loop Doctor): Strictly read-only causal screening with signed case trails and zero plant-write risk.",
    ],
    note: "Starting read-only eliminates plant security blockers and lets sites verify real value in days instead of months.",
  },
  {
    n: 5,
    title: "Safety-Wall Patents Cluster in Cars, Leaving Refineries, Reactors, and Medical Pumps Underserved",
    points: [
      "Active patent holders: Ford holds granted U.S. vehicle barrier-function patents (US 12,780,196; US 12,296,845); Schlumberger holds US 12,742,379.",
      "Where the gap sits: Barrier-function IP clusters in automotive obstacle avoidance rather than industrial or medical equipment.",
      "Our wedge (Safety Limit Shield): Idle-backup tracking (12.5s → 0.3s), wall-heat balancing (+35.0% safe feed), and active-dose guards (40 → 0 min low sugar).",
    ],
    note: "Show investors how automotive safety-wall math transfers directly into much larger underserved industrial and medical markets.",
  },
  {
    n: 6,
    title: "Grid Battery Bidders Chase Peak Prices While Leaving Auditable Outage Reserves Unverified",
    points: [
      "Active players: Fluence Mosaic, Tesla Autobidder, Stem PowerTrack Optimizer, Habitat Energy EVOLVE, Valo GEMS, and Gridmatic.",
      "Where they stall: Pure price-arbitrage bidding can drain battery charge right before a sudden generator shutdown.",
      "Our wedge (Economic Dispatch Twin): Cuts cold-storage power cost 10.1% while holding a 25% reserve floor (59.88 Hz vs 58.98 Hz blackout trip).",
    ],
    note: "Utilities and regulators need auditable reserve-survival proof, not just peak-revenue backtests.",
  },
  {
    n: 7,
    title: "Fab Virtual Checks Drop Across Unseen Chambers, Creating a Wedge for Slope Tracking and Post-Clean Fallback",
    points: [
      "Active leaders: Samsung Electronics (SPIE XLI papers 14534-18 & 14534-21), TSMC (adaptive ML patents), ASML, and CEA-LETI.",
      "Where they stall: Optical virtual checks hit R² = 0.82 in-period but drop to 0.57 on unseen chambers and fail silently after wet-cleans.",
      "Our wedge (Batch Drift Guardian): Dual offset-and-slope tracking (+0.262 → -0.001 lag) with automatic fallback to physical checks after cleaning.",
    ],
    note: "Highlight that knowing when to turn a software estimate off is just as valuable as building the estimate itself.",
  },
  {
    n: 8,
    title: "Control OS Owns the Open Top-Right Quadrant: Zero-Write Deployment Plus Physical Guarantees",
    points: [
      "Legacy incumbents (AspenTech DMC3): High physics rigor, but slow to deploy and heavy on specialist upkeep.",
      "Autonomous AI startups (Imubit): Fast value claims, but require direct plant-write trust on day one.",
      "Analytics tools (Seeq, Quartic): Read-only and safe, but lack first-principles physical-limit screening and safety proofs.",
    ],
    note: "Point to the top-right quadrant of the positioning chart: high physical rigor plus zero-write deployment speed.",
  },
  {
    n: 9,
    title: "Defensibility Comes From Four Uncrowded IP Pillars and Compounding Site Case Memory",
    points: [
      "Avoid crowded claims: Skip broad automotive obstacle-avoidance claims already held by major automakers.",
      "Four open IP pillars: Read-only quiet-log causal gating, idle-backup safety tracking, reserve-floor dispatch verification, and post-clean virtual-check gating.",
      "Compounding trust moat: Every site investigation creates a signed case trail and local reliability memory.",
    ],
    note: "Investors care about defensibility: our moat combines physical-limit algorithms with compounding, site-verified case memory.",
  },
  {
    n: 10,
    title: "Measured Physical Simulations Back Every Product Wedge With Concrete Gains",
    points: [
      "Valve stops & early sensing: 78.7% less post-stop surge (22.24 → 4.75) and 95.0% less vessel error (10.76 → 0.53).",
      "Safety walls: 0.3s emergency takeover (0.0s breach) and +35.0% safe furnace feed.",
      "Power, fabs & health: 10.1% power savings, -0.001 wafer lag, 59.88 Hz outage survival, and 0 min low blood sugar.",
    ],
    note: "Every number reproduces cleanly on any laptop without specialized hardware.",
  },
  {
    n: 11,
    title: "A Read-Only Wedge Removes Plant Security Blockers and Expands Across One Shared Case Vault",
    points: [
      "Day 1 (Zero Risk): Drop read-only CSV exports or connect read-only feeds into Loop Doctor with zero valve writes.",
      "Week 2 (Signed Proof): Score real before/after error reductions inside a signed Plant Case record.",
      "Quarter 1 (Expansion): Add Safety Limit Shield, Economic Dispatch Twin, and Batch Drift Guardian on the same Case Vault.",
    ],
    note: "Walk buyers through the land-and-expand path that removes plant-floor adoption friction.",
  },
  {
    n: 12,
    title: "Every Product Claim Stays Bounded by Honest Field Disproof Tests",
    points: [
      "Honest boundary: Repeatable simulations prove physical mechanisms, not live-plant savings before a site-approved side-by-side trial.",
      "Disproof standard: Every product module names the exact field observation that would falsify its benefit.",
      "Next step: Run a zero-write read-only pilot on one real plant CSV export in /studio.",
    ],
    note: "Close by inviting investors, partners, and plant leaders to run a zero-write read-only pilot on one real CSV export.",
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
        kicker="MARKET, RESEARCH & PATENTS"
        title={
          <>
            Where control engineering is headed — and the <em>open startup white spaces</em>.
          </>
        }
        dek="A plain-language survey of current research frontiers, active companies, granted U.S. patents, and the four open product wedges backed by measured physical simulations."
        readFirstHref="#strategy-boundary"
        tag={<StatusTag kind="reading">2025–2026 market scan</StatusTag>}
      />

      <div style={{ margin: "1.25rem 0" }}>
        <StatStrip
          label="Strategy landscape summary"
          items={[
            { label: "Industry Sectors Mapped", value: "4" },
            { label: "Active Companies Tracked", value: "15+" },
            { label: "Patent & Conference Anchors", value: "6" },
            { label: "Measured Simulations", value: "16" },
          ]}
        />
      </div>

      {/* COMPETITIVE WHITE-SPACE POSITIONING MAP */}
      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>COMPETITIVE POSITIONING</small>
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
            <circle cx="176" cy="96" r="10" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="176" y="122" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">AspenTech DMC3</text>
            <text x="176" y="136" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Legacy plant control (slow upkeep)</text>

            <circle cx="298" cy="78" r="9" fill="var(--sand)" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="298" y="102" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">Ford US 12,780,196</text>
            <text x="298" y="116" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Vehicle-only safety walls</text>

            <circle cx="170" cy="236" r="10" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="170" y="262" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">Imubit</text>
            <text x="170" y="276" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Direct-write plant RL</text>

            <circle cx="304" cy="252" r="10" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="304" y="278" textAnchor="middle" fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-label)">Fluence / Tesla</text>
            <text x="304" y="292" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Market price bidding</text>

            <circle cx="566" cy="238" r="10" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.6" />
            <text x="566" y="264" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">Seeq / Quartic.ai</text>
            <text x="566" y="278" textAnchor="middle" fill="var(--muted)" fontSize="9.5">Read-only analytics (no safety walls)</text>

            <circle cx="578" cy="106" r="16" fill="var(--rust)" stroke="var(--ink)" strokeWidth="2" />
            <circle cx="578" cy="106" r="24" fill="none" stroke="var(--rust)" strokeWidth="1.5" strokeDasharray="4 3" />
            <text x="578" y="144" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="12.5" fontWeight="700" fontFamily="var(--font-label)">
              Control OS
            </text>
            <text x="578" y="160" textAnchor="middle" fill="var(--ink)" fontSize="10" fontFamily="var(--font-body)">
              Zero-write trust + physical proofs + signed case trail
            </text>
          </svg>
        </figure>
      </section>

      {/* RESEARCH & PATENT SHIFT TIMELINE */}
      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>RESEARCH &amp; PATENT SHIFT</small>
        <h2>How global patents shifted from fixed rules to physics + safety walls</h2>
        <figure className="sd-concept-fig" aria-label="Three-era control engineering patent and research timeline">
          <svg viewBox="0 0 760 215" role="img" aria-label="Three-era research and patent shift diagram" style={{ width: "100%", height: "auto", display: "block" }}>
            <rect x="0" y="0" width="760" height="215" rx="8" fill="var(--paper)" stroke="var(--line-strong)" />
            <line x1="76" y1="74" x2="684" y2="74" stroke="var(--ink)" strokeWidth="2.4" />

            <circle cx="140" cy="74" r="11" fill="var(--sand)" stroke="var(--ink)" strokeWidth="2" />
            <text x="140" y="48" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">BEFORE 2010</text>
            <rect x="44" y="98" width="192" height="94" rx="6" fill="var(--page)" stroke="var(--line-strong)" />
            <text x="140" y="118" textAnchor="middle" fill="var(--ink)" fontSize="11.5" fontWeight="700" fontFamily="var(--font-label)">Classical Fixed Rules</text>
            <text x="140" y="138" textAnchor="middle" fill="var(--muted)" fontSize="10">Hand-tuned single loops</text>
            <text x="140" y="155" textAnchor="middle" fill="var(--muted)" fontSize="10">Fixed linear plant models</text>
            <text x="140" y="176" textAnchor="middle" fill="var(--ink)" fontSize="9.5" fontWeight="700">Breaks when flow slows or fouls</text>

            <circle cx="380" cy="74" r="11" fill="var(--sand)" stroke="var(--ink)" strokeWidth="2" />
            <text x="380" y="48" textAnchor="middle" fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">2015–2024</text>
            <rect x="284" y="98" width="192" height="94" rx="6" fill="var(--sand)" fillOpacity="0.45" stroke="var(--line-strong)" />
            <text x="380" y="118" textAnchor="middle" fill="var(--ink)" fontSize="11.5" fontWeight="700" fontFamily="var(--font-label)">Data-Only Models</text>
            <text x="380" y="138" textAnchor="middle" fill="var(--muted)" fontSize="10">Trained on quiet plant logs</text>
            <text x="380" y="155" textAnchor="middle" fill="var(--muted)" fontSize="10">Black-box optimization claims</text>
            <text x="380" y="176" textAnchor="middle" fill="var(--ink)" fontSize="9.5" fontWeight="700">Wrong sign (-0.40) &amp; blind drift</text>

            <circle cx="620" cy="74" r="13" fill="var(--rust)" stroke="var(--ink)" strokeWidth="2" />
            <text x="620" y="48" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="11" fontWeight="700" fontFamily="var(--font-label)">2025–2026+</text>
            <rect x="524" y="98" width="192" height="94" rx="6" fill="var(--sand)" fillOpacity="0.6" stroke="var(--rust)" strokeWidth="1.6" />
            <text x="620" y="118" textAnchor="middle" fill="var(--ink)" fontSize="11.5" fontWeight="700" fontFamily="var(--font-label)">Physics + Safety Walls</text>
            <text x="620" y="138" textAnchor="middle" fill="var(--ink)" fontSize="10">Read-only causal screening</text>
            <text x="620" y="155" textAnchor="middle" fill="var(--ink)" fontSize="10">Hard runtime limit guards</text>
            <text x="620" y="176" textAnchor="middle" fill="var(--rust-dark, var(--rust))" fontSize="9.5" fontWeight="700">MDPI 2025 &amp; USPTO 2026</text>
          </svg>
        </figure>
      </section>

      {/* MEASURED IMPACT */}
      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>MEASURED IMPACT</small>
        <h2>Verified simulation gains behind each product wedge</h2>
        <figure className="sd-concept-fig" aria-label="Verified impact bar chart across four startup areas">
          <svg viewBox="0 0 760 230" role="img" aria-label="Verified lab impact comparison bars" style={{ width: "100%", height: "auto", display: "block" }}>
            <rect x="0" y="0" width="760" height="230" rx="8" fill="var(--paper)" stroke="var(--line-strong)" />
            {[
              { y: 38, label: "Loop Doctor · Plant Loops", pct: 95, metric: "95.0% less vessel error · 78.7% less post-stop surge", accent: false },
              { y: 86, label: "Safety Limit Shield · Hard Walls", pct: 97, metric: "97.6% faster takeover (12.5s → 0.3s) · +35.0% safe feed", accent: false },
              { y: 134, label: "Economic Dispatch Twin · Grid Power", pct: 82, metric: "10.1% lower power cost · 59.88 Hz outage survival (0 short)", accent: false },
              { y: 182, label: "Batch Drift Guardian · Chip Fabs", pct: 99, metric: "99.6% steady lag cut (+0.262 → -0.001) · 3.9× calmer moves", accent: true },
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

      {/* READ-ONLY PLANT BOUNDARY */}
      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>DAY-ONE SAFE DEPLOYMENT</small>
        <h2>Why sites can test Control OS without risking live valves</h2>
        <ReadOnlyBoundaryDiagram />
      </section>

      {/* STARTUP & PATENT EXPLORER */}
      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>STARTUP &amp; PATENT LANDSCAPE</small>
        <h2>Compare active players, gaps, and patents by sector</h2>
        <div className="sd-filter-row" role="group" aria-label="Filter startup area" style={{ marginBottom: "1rem" }}>
          {[
            ["all", "All Sectors"],
            ["plant", "Plant Loops"],
            ["safety", "Safety Walls"],
            ["grid", "Grid Storage"],
            ["fab", "Chip Fabs"],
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
                <StatusTag kind="reading">2025–2026</StatusTag>
              </div>
              <h3>{area.title}</h3>
              <p><strong>Active Players:</strong> {area.players}</p>
              <p><strong>Problem:</strong> {area.problem}</p>
              <p><strong>White Space / Gap:</strong> {area.gap}</p>
              <p><strong>Unique Value Wedge:</strong> {area.wedge}</p>
              <p><strong>Measured Proof:</strong> {area.proof}</p>
              <p style={{ fontSize: "0.85rem", color: "var(--muted)" }}><strong>Patent &amp; Research Anchor:</strong> {area.patentAnchor}</p>
            </article>
          ))}
        </div>
      </section>

      {/* INTERACTIVE DECK PREVIEW */}
      <section className="panel" style={{ marginTop: "1.25rem" }}>
        <small>PRESENTATION BRIEF ({activeSlide.n} / {STRATEGY_SLIDES.length})</small>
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
