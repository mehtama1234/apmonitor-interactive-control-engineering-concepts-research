import Link from "next/link";

const surfaces = [
  ["/workspaces#fleet", "Plant & Fleet Pulse", "Triage simulated fleet states and inspect operating constraints."],
  ["/workspaces#loop-doctor", "Loop Doctor", "Review historian evidence, competing explanations, and loop interactions."],
  ["/workspaces#safety", "Safety Shield", "Explore constraint-aware recommendations in simulation."],
  ["/workspaces#economics", "Economic Twin", "Compare bounded dispatch choices against prices and operating limits."],
  ["/workspaces#drift", "Drift Guardian", "Compare operating regimes and identify evidence gaps."],
  ["/workspaces#research", "First Principles & Findings", "Browse the research catalog, assumptions, and disproof tests."],
];

export default function Home() {
  return <div className="marketing">
    <header className="marketing-nav"><Link className="marketing-brand" href="/">∿ CONTROL OS</Link><nav aria-label="Main navigation"><Link href="/platform">Platform</Link><Link href="/workspaces">Workspaces</Link><Link href="/trust">Trust & boundaries</Link><Link className="sd-btn sd-btn--primary" href="/studio">Open studio ↗</Link></nav></header>
    <section className="hero"><p className="eyebrow">CONTROL ENGINEERING · EVIDENCE TO DECISION</p><h1>Make the next control decision easier to explain.</h1><p className="hero-copy">Control OS brings historian evidence, process constraints, competing explanations, and bounded simulations into one reviewable workspace—so engineering teams can decide what to investigate next.</p><div className="hero-actions"><Link className="sd-btn sd-btn--primary" href="/studio">Explore the operator studio ↗</Link><Link className="sd-btn sd-btn--quiet" href="/platform">See how it works</Link></div><div className="hero-note sd-note sd-note--read"><strong>READ-ONLY DECISION SUPPORT</strong><span>Simulation changes demo scenarios only. Diagnosis analyzes submitted evidence. Control OS does not issue plant commands.</span></div></section>
    <section className="section"><div className="section-heading"><p className="eyebrow">ONE INVESTIGATION, CONNECTED</p><h2>From a signal that looks wrong to a documented next step.</h2><p>Keep the evidence, the reasoning, and the limits of the analysis visible together.</p></div><div className="path-grid"><article><b>01 · Observe</b><h3>Bring the operating context</h3><p>Review recorded lab scenarios, fleet summaries, or locally loaded historian evidence.</p></article><article><b>02 · Explain</b><h3>Test more than one cause</h3><p>Compare loop interaction, operating regime, excitation support, and constraint behavior.</p></article><article><b>03 · Decide</b><h3>Leave a reviewable trail</h3><p>Capture human checks, evidence references, and follow-up in the Plant Case workflow.</p></article></div></section>
    <section className="section section-tint"><div className="section-heading"><p className="eyebrow">PRODUCT WORKSPACES</p><h2>One platform, six ways into the problem.</h2><p>Each workspace is backed by the current API and browser analysis flows. Open the directory to see inputs and operating boundaries.</p></div><div className="surface-grid">{surfaces.map(([href,title,copy],i)=><Link className="surface-card" href={href} key={title}><span>0{i+1} / WORKSPACE</span><h3>{title}</h3><p>{copy}</p><b>Explore →</b></Link>)}</div><p className="section-link"><Link href="/workspaces">View all workspaces and research tools ↗</Link></p></section>
    <section className="closing"><p className="eyebrow">START WITH THE EVIDENCE</p><h2>Explore the platform as it is today.</h2><p>Connect the local API for live diagnosis and simulation. When it is unavailable, the studio explains which browser snapshots or local kernels are in use.</p><Link className="sd-btn sd-btn--primary" href="/studio">Open the studio ↗</Link></section>
    <footer className="marketing-footer"><span>CONTROL OS · Engineering decision support</span><span><Link href="/platform">Platform</Link> · <Link href="/trust">Trust</Link> · <Link href="/pilot">Historian pilot</Link> · <Link href="/study">Shadow study</Link></span></footer>
  </div>;
}
