"use client";
import { useEffect, useRef, useState } from "react";
import { Catalog, Run, Tick, origin, request, snapshot } from "../lib/api";
import { groups, limits, ShellNav, titles } from "../components/ShellNav";
import { Channels } from "../components/Channels";
import { Chart } from "../components/Chart";
import { HistorianReview } from "../components/HistorianReview";
import { LoopDoctorView } from "../components/LoopDoctorView";
import { SafetyShieldView } from "../components/SafetyShieldView";
import { EconomicTwinView } from "../components/EconomicTwinView";
import { DriftGuardianView } from "../components/DriftGuardianView";
import { WhyLadderDrawer } from "../components/WhyLadderDrawer";

export default function Studio() {
  const [view, setView] = useState(0),
    [id, setId] = useState(13),
    [catalog, setCatalog] = useState<Catalog>(),
    [run, setRun] = useState<Run>();
  const [frames, setFrames] = useState<Tick[]>([]),
    [drawer, setDrawer] = useState(false),
    [offline, setOffline] = useState(false),
    [error, setError] = useState("");
  const [setting, setSetting] = useState<number>(),
    [revision, reload] = useState(0);
  const socket = useRef<WebSocket | null>(null),
    seq = useRef(0);
  const lab = "lab" + String(id).padStart(2, "0"),
    frame = frames.at(-1);
  useEffect(() => {
    let active = true;
    request<Catalog>("catalog/overview")
      .catch(() => snapshot<Catalog>("catalog"))
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch(() => setError("Could not load catalog."));
    return () => {
      active = false;
    };
  }, [revision]);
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
  }, [lab]);
  function choose(n: number) {
    setView(n);
    setId(groups[n][0]);
    setDrawer(false);
  }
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
          <span className="mode">{frame?.os_mode ?? "STATIC DEMO"}</span>
          <button onClick={() => setDrawer(true)}>Why ladder ↗</button>
        </div>
        <div className="strip">
          {limits.map((l) => (
            <span className={frame?.active_limit === l ? "warn" : ""} key={l}>
              ● {l.replaceAll("_", " ")}
            </span>
          ))}
        </div>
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
    </div>
  );
}
