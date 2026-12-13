"use client";
import { useEffect, useRef, useState } from "react";
import { Catalog, Run, Tick, origin, request, snapshot, isApiTransportSecure, isDiagnosisTransportSecure, isLocalApiOrigin, refreshRemoteConsentFromStorage, setRemoteDemoTrafficEnabled, setRemoteDiagnosisEnabled } from "../../lib/api";
import { groups, limits, ShellNav, titles } from "../../components/ShellNav";
import { Channels } from "../../components/Channels";
import { Chart } from "../../components/Chart";
import { HistorianReview } from "../../components/HistorianReview";
import { LoopDoctorView } from "../../components/LoopDoctorView";
import { SafetyShieldView } from "../../components/SafetyShieldView";
import { EconomicTwinView } from "../../components/EconomicTwinView";
import { DriftGuardianView } from "../../components/DriftGuardianView";
import { WhyLadderDrawer } from "../../components/WhyLadderDrawer";
import { ActiveCaseRibbon } from "../../components/ActiveCaseRibbon";

export default function Studio() {
  const [view, setView] = useState(0),
    [id, setId] = useState(13),
    [catalog, setCatalog] = useState<Catalog>(),
    [run, setRun] = useState<Run>();
  const [catalogSource, setCatalogSource] = useState<"loading" | "backend" | "snapshot">("loading");
  const [frames, setFrames] = useState<Tick[]>([]),
    [drawer, setDrawer] = useState(false),
    [offline, setOffline] = useState(false),
    [error, setError] = useState("");
  const [setting, setSetting] = useState<number>(),
    [revision, reload] = useState(0);
  const localApiOrigin = isLocalApiOrigin();
  const secureDiagnosisTransport = isDiagnosisTransportSecure();
  const [remoteDemoConsent, setRemoteDemoConsent] = useState(false);
  const [remoteDiagnosisConsent, setRemoteDiagnosisConsent] = useState(false);
  const socket = useRef<WebSocket | null>(null),
    seq = useRef(0);
  const lab = "lab" + String(id).padStart(2, "0"),
    frame = frames.at(-1);
  useEffect(() => {
    const key = new URLSearchParams(window.location.search).get("workspace");
    const initial = ({ fleet: 0, "loop-doctor": 1, safety: 2, economics: 3, drift: 4, research: 5 } as Record<string, number>)[key || ""];
    if (initial !== undefined) { setView(initial); setId(groups[initial][0]); }
  }, []);
  useEffect(() => {
    let active = true;
    request<Catalog>("catalog/overview")
      .then((data) => {
        if (active) setCatalogSource("backend");
        return data;
      })
      .catch(async () => {
        if (active) setCatalogSource("snapshot");
        return snapshot<Catalog>("catalog");
      })
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch(() => setError("Could not load catalog."));
    return () => {
      active = false;
    };
  }, [revision]);
  useEffect(() => {
    const refreshConsent = () => {
      const consent = refreshRemoteConsentFromStorage();
      setRemoteDemoConsent(consent.demoTraffic);
      setRemoteDiagnosisConsent(consent.diagnosis);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key.startsWith("control-os.remote-diagnosis.v1:") ||
          event.key.startsWith("control-os.remote-demo-traffic.v1:")) refreshConsent();
    };
    refreshConsent();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  useEffect(() => {
    let active = true;
    const key = ++seq.current;
    setRun(undefined);
    setError("");
    request<Run>("sandbox/" + lab + "/run", { params: {} })
      .then((r) => ({ r, demo: false }))
      .catch(async () => ({ r: await snapshot<Run>(lab), demo: true }))
      .then(({ r, demo }) => {
        if (active && key === seq.current) {
          setRun(r);
          setOffline(demo);
          setSetting(r.experiment.value);
        }
      })
      .catch(() => {
        if (active) setError("Could not load lab replay.");
      });
    return () => {
      active = false;
    };
  }, [lab, revision]);
  useEffect(() => {
    let active = true,
      timer: ReturnType<typeof setTimeout>;
    setFrames([]);
    if (!isApiTransportSecure() || (!localApiOrigin && !remoteDemoConsent)) return;
    function connect() {
      const ws = new WebSocket(
        origin.replace(/^http/, "ws") + "/ws/stream/" + lab,
      );
      socket.current = ws;
      ws.onmessage = (e) => {
        if (active) {
          const tick = JSON.parse(e.data) as Tick;
          setFrames((prev) => [...prev.slice(-499), tick]);
        }
      };
      ws.onclose = () => {
        if (active) {
          setFrames([]);
          timer = setTimeout(connect, 4000);
        }
      };
    }
    connect();
    return () => {
      active = false;
      clearTimeout(timer);
      socket.current?.close();
    };
  }, [lab, localApiOrigin, remoteDemoConsent]);
  function choose(n: number) {
    setView(n);
    setId(groups[n][0]);
    setDrawer(false);
    const key = ["fleet", "loop-doctor", "safety", "economics", "drift", "research"][n];
    const studioPath = window.location.pathname.endsWith(".html") ? "/studio.html" : "/studio";
    window.history.replaceState(null, "", `${studioPath}?workspace=${key}`);
  }
  const [studioCmd, setStudioCmd] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setStudioCmd((prev) => !prev);
        return;
      }
      if (e.key === "Escape") {
        setDrawer(false);
        setStudioCmd(false);
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < groups.length) {
          e.preventDefault();
          choose(idx);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  function inject(type: string) {
    if (socket.current?.readyState === WebSocket.OPEN)
      socket.current.send(JSON.stringify({ action: "inject_fault", type }));
  }
  async function rerun() {
    if (!run) return;
    const key = ++seq.current;
    try {
      const r = await request<Run>("sandbox/" + lab + "/run", {
        params: { [run.experiment.parameter]: setting },
      });
      if (key === seq.current) {
        setRun(r);
        setOffline(false);
        setError("");
      }
    } catch {
      if (key === seq.current)
        setError("Run unavailable. Showing the previous result.");
    }
  }
  const card = catalog?.cards.find(
    (c) => c.id.split(":").at(-1) === run?.lab_id.slice(6).replaceAll("_", "-"),
  );
  return (
    <div className="shell">
      <ShellNav view={view} choose={choose} />
      <main>
        <div className="toolbar">
          <label>
            Asset{" "}
            <select
              aria-label="Active asset"
              value={id}
              onChange={(e) => setId(+e.target.value)}
            >
              {groups[view].map((n) => (
                <option key={n} value={n}>
                  {catalog?.labs[n - 1]?.topic.split(" (")[0] || "Lab " + n}
                </option>
              ))}
            </select>
          </label>
          <span
            className={`api-status sd-badge sd-badge--status api-status--${catalogSource}`}
            role="status"
            aria-live="polite"
            title="Catalog source for this session"
          >
            <span className="sd-badge__dot" aria-hidden="true" />
            {catalogSource === "backend" ? "API connected" : catalogSource === "snapshot" ? "Browser snapshot" : "Connecting"}
          </span>
          <span className="mode sd-badge sd-badge--status">
            <span className="sd-badge__dot" aria-hidden="true" />
            {frame?.os_mode ?? "STATIC DEMO"}
          </span>
          <label>
            Theme{" "}
            <select
              aria-label="Signal Desk theme"
              defaultValue="research-light"
              onChange={(e) => {
                document.documentElement.dataset.theme = e.target.value;
                try { window.localStorage.setItem("control-os.theme.v1", e.target.value); } catch {}
              }}
            >
              <option value="research-light">Research Light</option>
              <option value="research-dark">Control Room Dark</option>
              <option value="pitch">High-Contrast Pitch</option>
            </select>
          </label>
          {view !== 1 && (
            <button onClick={() => choose(1)}>Case timeline ↗</button>
          )}
          <button type="button" onClick={() => setStudioCmd(true)}>Jump ⌘K</button>
          <button onClick={() => setDrawer(true)}>Why ladder ↗</button>
        </div>
        <ActiveCaseRibbon onOpenLoopDoctor={() => choose(1)} />
        <div className="strip">
          {limits.map((l) => (
            <span
              className={`sd-tag ${frame?.active_limit === l ? "sd-tag--proposal warn" : "sd-tag--reading"}`}
              key={l}
            >
              ● {l.replaceAll("_", " ")}
            </span>
          ))}
        </div>
        <aside className="authority-note sd-note sd-note--read" aria-label="Read-only authority boundary">
          <strong>READ-ONLY DECISION SUPPORT</strong>
          <span>Simulation controls change demo scenarios only. Diagnosis requests analyze evidence; they do not issue plant commands.</span>
          <p role="note">Cross-loop diagnosis includes your loop/tag labels with aligned numeric arrays. Requests are limited to reviewed analysis fields; raw files, filenames, timestamps, source-row positions, Plant Case IDs, and case notes stay in this browser.</p>
          <span>{localApiOrigin
            ? <>Cross-loop, drift, safety, economic, and RGA analyses can send parsed inputs—not the uploaded CSV file—to the local API at <code>{origin}</code>. Offline TypeScript analysis runs in this browser.</>
            : remoteDiagnosisConsent && secureDiagnosisTransport
              ? <>Remote diagnosis is enabled. Cross-loop, drift, safety, economic, and RGA analyses may send parsed inputs—not the uploaded CSV file—to <code>{origin}</code> over HTTPS. Offline TypeScript analysis runs in this browser when the API is unavailable.</>
              : remoteDiagnosisConsent
                ? <>Remote consent is saved, but diagnosis is blocked because this endpoint does not use HTTPS. Configure a secure remote endpoint or use the local API.</>
              : <>Remote diagnosis is off. These analyses run in this browser unless you enable sending parsed inputs to <code>{origin}</code>.</>}</span>
          {!localApiOrigin && <label className="api-consent">
            <input
              type="checkbox"
              checked={remoteDiagnosisConsent}
              disabled={!secureDiagnosisTransport && !remoteDiagnosisConsent}
              onChange={(event) => {
                const enabled = event.target.checked;
                setRemoteDiagnosisConsent(enabled);
                setRemoteDiagnosisEnabled(enabled);
              }}
            />
            Allow parsed diagnosis inputs to this API host (remember on this device)
          </label>}
          {!localApiOrigin && <p role="note">This browser preference is not site approval. Use remote diagnosis only with a site-approved endpoint and data-handling plan.</p>}
          {!localApiOrigin && !secureDiagnosisTransport && <p role="note">Remote diagnosis requires HTTPS. Local loopback APIs may use HTTP.</p>}
          {!localApiOrigin && <p role="note">Catalog and synthetic demo traffic uses this API host only after separate opt-in. It sends lab settings and simulated fault labels, not historian CSVs or Plant Case records. Remote demo traffic requires HTTPS; review <code>vision/architecture/REMOTE-DATA-FLOW.md</code> before a site deployment.</p>}
          {!localApiOrigin && <label className="api-consent">
            <input
              type="checkbox"
              checked={remoteDemoConsent}
              disabled={!secureDiagnosisTransport && !remoteDemoConsent}
              onChange={(event) => {
                const enabled = event.target.checked;
                setRemoteDemoConsent(enabled);
                setRemoteDemoTrafficEnabled(enabled);
              }}
            />
            Allow synthetic catalog and simulator traffic to this API host (remember on this device)
          </label>}
          {!localApiOrigin && !secureDiagnosisTransport && <p role="note">Remote API and diagnosis traffic require HTTPS. Local loopback APIs may use HTTP.</p>}
          <details className="api-payload-details">
            <summary>Diagnosis payload fields</summary>
            <p>Only fields for the selected analysis are sent. Uploaded CSV files, filenames, timestamps, source-row metadata, and case notes are not included in diagnosis requests.</p>
            <ul>
              <li>Cross-loop: loop identifiers, aligned PV/SP arrays, and maximum lag.</li>
              <li>Counterfactual remediation: aligned upstream PV and downstream PV/SP arrays, lead samples, optional safety ceiling, and command bounds; the CSV, loop labels, timestamps, and case ID stay in the browser.</li>
              <li>Drift: baseline/current PV and SP arrays, plus OP arrays when both windows provide them.</li>
              <li>Safety: PV/SP arrays, safety ceiling, response time, alpha, and command bounds.</li>
              <li>Economic: tariff values, reserve and dispatch settings, and contingency settings.</li>
              <li>RGA: the edited gain matrix and a zero feed-step setting.</li>
            </ul>
          </details>
        </aside>
        <div className="heading">
          <small>CONTROL ENGINEERING / STUDIO</small>
          <h1>{titles[view]}</h1>
        </div>
        {error && (
          <p role="alert">
            {error} <button onClick={() => reload((v) => v + 1)}>Retry</button>
          </p>
        )}
        {view === 0 && (
          <>
            <div className="cards">
              {limits.map((l) => (
                <article key={l}>
                  <small>{l.replaceAll("_", " ")}</small>
                  <h3>
                    {frame?.active_limit === l
                      ? "Intervening"
                      : frame
                        ? "Monitoring"
                        : "Snapshot"}
                  </h3>
                  <span>
                    {catalog?.labs.filter((r) => r.fundamental_limit === l)
                      .length ?? "–"}{" "}
                    linked labs
                  </span>
                </article>
              ))}
            </div>
            <section className="panel">
              <h2>Intervention feed</h2>
              {frames
                .filter((f) => f.clamped)
                .slice(-3)
                .reverse()
                .map((f) => (
                  <p key={f.t}>
                    {f.t.toFixed(1)} s · {f.active_limit} · requested{" "}
                    {f.u_nom.toFixed(3)} → selected {f.u_safe.toFixed(3)}
                  </p>
                ))}
              {!frames.some((f) => f.clamped) && (
                <p>
                  {frame
                    ? "No interventions in the current window."
                    : "Offline · select a recorded lab below."}
                </p>
              )}
            </section>
          </>
        )}
        {view === 1 && <HistorianReview />}
        {view === 1 && run && <LoopDoctorView run={run} />}
        {view === 2 && run && <SafetyShieldView frames={frames} run={run} />}
        {view === 3 && <EconomicTwinView frame={frame} inject={inject} />}
        {view === 4 && <DriftGuardianView frame={frame} inject={inject} />}
        {view === 5 && catalog && (
          <section className="panel">
            <h2>Research catalog</h2>
            <details open>
              <summary>16 first-principles cards</summary>
              {catalog.cards.map((c) => (
                <details key={c.id}>
                  <summary>{c.title}</summary>
                  <p>{c.layer_1_plain_answer}</p>
                  <p>{c.why_ladder.disproof_test}</p>
                  <small>{c.revision_data.review_status}</small>
                </details>
              ))}
            </details>
            <details>
              <summary>10 pinned papers</summary>
              {catalog.papers.map((p) => (
                <p key={p.pin}>
                  <a href={p.url}>{p.title}</a> · {p.pin}
                </p>
              ))}
            </details>
          </section>
        )}
        {run ? (
          <>
            <section className="panel">
              <small>
                {offline ? "STATIC DEMO" : "SIMULATION"} · {lab.toUpperCase()}
              </small>
              <h2>{run.topic.split(" (")[0]}</h2>
              <p>{run.plain_explanation}</p>
              <div className="controls">
                <label>
                  {run.experiment.parameter.replaceAll("_", " ")}{" "}
                  <b>{setting}</b>
                  <input
                    type="range"
                    min={run.experiment.min}
                    max={run.experiment.max}
                    step={(run.experiment.max - run.experiment.min) / 100}
                    value={setting}
                    disabled={offline}
                    onChange={(e) => setSetting(+e.target.value)}
                  />
                </label>
                <button onClick={offline ? () => reload((v) => v + 1) : rerun}>
                  {offline ? "Reconnect" : "Run simulation"}
                </button>
              </div>
            </section>
            <Chart run={run} />
            <Channels run={run} />
            <details className="panel">
              <summary>
                Measured results · {Object.keys(run.metrics).length} metrics
              </summary>
              <dl>
                {Object.entries(run.metrics).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k.replaceAll("_", " ")}</dt>
                    <dd>{String(v)}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </>
        ) : (
          <p aria-live="polite">Loading lab replay…</p>
        )}
      </main>
      {drawer && (
        <WhyLadderDrawer
          card={card}
          frame={frame}
          close={() => setDrawer(false)}
        />
      )}
      {studioCmd && (
        <div
          className="sd-cmd-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Studio quick jump palette"
          onClick={(e) => {
            if (e.target === e.currentTarget) setStudioCmd(false);
          }}
        >
          <div className="sd-cmd-panel">
            <div className="sd-cmd-head">
              <input
                type="search"
                autoFocus
                placeholder="Jump to Studio workspace, 16 course units, 16 labs, or SOTA Atlas…"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                aria-label="Studio quick jump search"
              />
              <button type="button" className="sd-btn sd-btn--quiet sd-btn--sm" onClick={() => setStudioCmd(false)}>
                Esc
              </button>
            </div>
            <ul className="sd-cmd-list">
              {[
                { label: "Workspace 1 · Plant & Fleet Pulse", sub: "Fleet heatmap, read-only connector triage, NetworkPath & AlarmList", action: () => choose(0) },
                { label: "Workspace 2 · Loop Doctor", sub: "Historian LPM, excitation support, cross-loop ProcessSchematic & Plant Cases", action: () => choose(1) },
                { label: "Workspace 3 · Safety Shield", sub: "Layer C CBF-QP stress-test, anti-windup & FalsifierGauge", action: () => choose(2) },
                { label: "Workspace 4 · Economic Twin", sub: "Layer B TOU arbitrage vs Layer C physical reserve floor", action: () => choose(3) },
                { label: "Workspace 5 · Drift Guardian", sub: "Layer A regime drift & sample-support comparability", action: () => choose(4) },
                { label: "Workspace 6 · First Principles & Site Vault", sub: "Reliability memory, RBAC Vault audit log & auditable withdrawal", action: () => choose(5) },
                { label: "Course & Illustrated Writeups (/learn)", sub: "All 16 3-layer MML units with diagrams, Why-Ladders & transfer puzzles", href: "/learn" },
                { label: "Deterministic Zero-GPU Labs (/projects)", sub: "All 16 executable control labs with verified metrics", href: "/projects" },
                { label: "SOTA Taxonomy & 3-Lens Atlas (/atlas)", sub: "Topics, subtopics, research problems, solution approaches & 3-Lens map", href: "/atlas" },
                { label: "4-Layer Platform Architecture (/platform)", sub: "Control OS stack explorer & 8 industrial verticals", href: "/platform" },
                { label: "Trust, Privacy & RBAC Boundaries (/trust)", sub: "Read-only authority, consent rules & Vault RBAC table", href: "/trust" },
              ]
                .filter((item) => {
                  const q = cmdQuery.trim().toLowerCase();
                  return !q || item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q);
                })
                .map((item) => (
                  <li key={item.label}>
                    {"href" in item && item.href ? (
                      <a href={item.href} className="sd-cmd-item" onClick={() => setStudioCmd(false)}>
                        <span className="sd-tag sd-tag--reading">PAGE</span>
                        <div>
                          <strong>{item.label}</strong>
                          <p>{item.sub}</p>
                        </div>
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="sd-cmd-item"
                        style={{ width: "100%", border: 0, background: "transparent", textAlign: "left", cursor: "pointer" }}
                        onClick={() => {
                          item.action?.();
                          setStudioCmd(false);
                        }}
                      >
                        <span className="sd-tag sd-tag--proposal">STUDIO</span>
                        <div>
                          <strong>{item.label}</strong>
                          <p>{item.sub}</p>
                        </div>
                      </button>
                    )}
                  </li>
                ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
