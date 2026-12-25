import os, shutil, socket, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
from contextlib import ExitStack
from playwright.sync_api import sync_playwright, expect
repo=Path(__file__).resolve().parents[3]
backend=repo/"platform/backend"
out=repo/"platform/frontend/out"
assert (out/"index.html").is_file()
def free_port():
    with socket.socket() as probe:
        probe.bind(("127.0.0.1",0))
        return probe.getsockname()[1]
web_port, api_port = free_port(), free_port()
web_origin=f"http://127.0.0.1:{web_port}"
api_origin=f"http://127.0.0.1:{api_port}"
temporary=tempfile.TemporaryDirectory(prefix="control-os-browser-")
test_site=Path(temporary.name)/"out"
shutil.copytree(out,test_site)
for asset in test_site.rglob("*"):
    if asset.is_file() and asset.suffix in {".html", ".js", ".json", ".map"}:
        content=asset.read_bytes()
        if b"http://localhost:8000" in content:
            asset.write_bytes(content.replace(b"http://localhost:8000",api_origin.encode()))
def ready(url):
    for _ in range(180):
        try:
            with urllib.request.urlopen(url,timeout=1): return
        except OSError:time.sleep(.25)
    raise RuntimeError(url)
with ExitStack() as cleanup:
    cleanup.callback(temporary.cleanup)
    def service(args,cwd,env=None):
        child=subprocess.Popen(args,cwd=cwd,env=env,stdout=subprocess.DEVNULL,stderr=sys.stderr)
        cleanup.callback(lambda:(child.terminate(),child.wait(timeout=10)))
        return child
    service([sys.executable,"-m","http.server",str(web_port),"--bind","127.0.0.1","--directory",str(test_site)],repo)
    ready(web_origin)
    pw=cleanup.enter_context(sync_playwright())
    browser=pw.chromium.launch(headless=True, executable_path=os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE") or shutil.which("chromium"))
    cleanup.callback(browser.close)
    tab=browser.new_page()
    errors=[]
    tab.on("pageerror", lambda e:errors.append(str(e)))
    tab.goto(web_origin,wait_until="domcontentloaded")
    expect(tab.get_by_role("heading",name="Make the next control decision easier to explain.")).to_be_visible()
    tab.goto(web_origin+"/platform.html",wait_until="domcontentloaded")
    expect(tab.get_by_role("heading",name="An evidence-to-action workflow, with the boundaries in view.")).to_be_visible()
    tab.goto(web_origin+"/workspaces.html",wait_until="domcontentloaded")
    expect(tab.get_by_role("heading",name="Start with the question you need to answer.")).to_be_visible()
    expect(tab.get_by_role("link",name="Open workspace ↗").first).to_have_attribute("href","/studio?workspace=fleet")
    tab.goto(web_origin+"/studio.html?workspace=loop-doctor",wait_until="domcontentloaded")
    expect(tab.get_by_role("button",name="Reconnect")).to_be_visible(timeout=20000)
    for name in ["Loop Doctor","Safety Shield","Economic Twin","Drift Guardian","First Principles & Findings"]:
        tab.get_by_role("navigation").get_by_role("button",name=name).click()
        expect(tab.get_by_role("heading",name=name,exact=True)).to_be_visible()
        expect(tab.locator(".plot").first).to_be_visible(timeout=15000)
    tab.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
    wide_csv=Path(temporary.name)/"wide-historian.csv"
    wide_csv.write_text(
        ",".join(f"c{index}" for index in range(129))+"\n"+",".join("1" for _ in range(129))+"\n",
        encoding="utf-8",
    )
    tab.get_by_label("Upload baseline CSV").set_input_files(str(wide_csv))
    expect(tab.get_by_text("CSV columns exceed the 128-column local import limit.",exact=True)).to_be_visible()
    for name in ["Safety Shield","Economic Twin"]:
        tab.get_by_role("navigation").get_by_role("button",name=name).click()
        expect(tab.get_by_text("Kernel · offline TypeScript",exact=True)).to_be_visible(timeout=10000)
    tab.get_by_role("navigation").get_by_role("button",name="Drift Guardian").click()
    tab.get_by_role("button",name="Load shifted-regime example").click()
    expect(tab.get_by_text("Kernel · offline TypeScript",exact=True)).to_be_visible(timeout=10000)
    tab.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
    tab.get_by_role("button",name="Load example baseline").click()
    tab.get_by_role("button",name="Open case").click()
    expect(tab.get_by_label("Case",exact=True)).not_to_have_value("")
    case_id=tab.get_by_label("Case",exact=True).input_value()
    for name in ["Safety Shield","Economic Twin"]:
        tab.get_by_role("navigation").get_by_role("button",name=name).click()
        expect(tab.get_by_text("Linked case · "+case_id,exact=True)).to_be_visible()
        tab.get_by_role("button",name="Reset pressure-surge example" if name=="Safety Shield" else "Reset 24h TOU tariff").click()
        expect(tab.get_by_text("Kernel · offline TypeScript",exact=True)).to_be_visible(timeout=10000)
    tab.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
    tab.get_by_role("button",name="Load unit multi-loop example").click()
    expect(tab.get_by_text("Kernel · offline TypeScript",exact=False).last).to_be_visible(timeout=10000)
    tab.get_by_role("button",name="Why ladder").click()
    expect(tab.get_by_role("heading",name="Disproof test")).to_be_visible()
    tab.get_by_role("button",name="Close").click()
    print("Offline overview, four workspaces, findings, charts and drawer passed",flush=True)
    backend_env=os.environ.copy()
    backend_env["CONTROL_OS_FRONTEND_ORIGIN"]=web_origin
    service([os.environ.get("CONTROL_OS_BACKEND_PYTHON", sys.executable),"-m","uvicorn","app.main:app","--host","127.0.0.1","--port",str(api_port)],backend,backend_env)
    ready(api_origin+"/api/v1/health")
    with urllib.request.urlopen(api_origin+"/api/v1/health",timeout=5) as response:
        assert response.headers.get("X-Control-OS-Revision")==os.environ.get("CONTROL_OS_BUILD_REVISION","unreleased")
    tab.reload()
    tab.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
    expect(tab.get_by_text("Diagnosis API · 120 simulated loops")).to_be_visible(timeout=20000)
    tab.get_by_role("button",name="Run characterization").click()
    expect(tab.get_by_text("LOOP PERFORMANCE MONITOR",exact=True)).to_be_visible(timeout=15000)
    expect(tab.get_by_text("EXCITATION SUPPORT",exact=True)).to_be_visible(timeout=15000)
    tab.get_by_role("navigation").get_by_role("button",name="Safety Shield").click()
    expect(tab.get_by_text("Kernel · configured API",exact=True)).to_be_visible(timeout=10000)
    rejected=[]
    def reject_safety(route):
        rejected.append(route.request.url)
        route.fulfill(status=422,content_type="application/json",headers={
            "Access-Control-Allow-Origin":web_origin,
            "Access-Control-Expose-Headers":"X-Control-OS-Version, X-Control-OS-Revision",
            "X-Control-OS-Version":"0.1.0",
            "X-Control-OS-Revision":os.environ.get("CONTROL_OS_BUILD_REVISION","unreleased"),
        },body='{"detail":"test validation rejection"}')
    tab.route(api_origin+"/api/v1/diagnose/safety-shield",reject_safety)
    tab.get_by_role("button",name="Reset pressure-surge example").click()
    expect(tab.locator("main").get_by_text("Diagnosis rejected (422).",exact=True)).to_be_visible()
    assert rejected
    failed_safety_events=tab.evaluate("""(caseId) => JSON.parse(localStorage.getItem("control-os.case-workspaces.v1." + caseId) || "[]")
      .filter(event => event.workspace === "safety" && event.status === "failed")""",case_id)
    assert failed_safety_events, "API validation rejection was not retained in the Plant Case"
    rejection=failed_safety_events[-1]
    assert rejection["execution"]=="fastapi" and rejection["apiRequestAttempted"] is True
    assert rejection["apiHostClass"]=="local"
    assert rejection["result"]=={"outcome":"request_rejected","route":"safety-shield","httpStatus":422}
    assert "request body" not in str(rejection).lower()
    tab.unroute(api_origin+"/api/v1/diagnose/safety-shield",reject_safety)
    tab.get_by_role("button",name="Reset pressure-surge example").click()
    expect(tab.get_by_text("Kernel · configured API",exact=True)).to_be_visible(timeout=10000)
    tab.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
    tab.locator("details").filter(has_text="safety · completed").first.locator("summary").click()
    expect(tab.get_by_text("failed · configured API · diagnosis result unavailable",exact=False)).to_be_visible()
    expect(tab.locator("details").filter(has_text="safety · completed").get_by_text("Request rejected · HTTP 422",exact=False)).to_be_visible()
    tab.get_by_role("navigation").get_by_role("button",name="Economic Twin").click()
    expect(tab.get_by_text("Kernel · configured API",exact=True)).to_be_visible(timeout=10000)
    tab.get_by_role("button",name="Reset 24h TOU tariff").click()
    tab.get_by_role("button",name="Simulate generator trip").click(timeout=20000)
    expect(tab.get_by_text("Active fault · generator_trip")).to_be_visible()
    tab.get_by_role("button",name="Simulate delay shift").click()
    expect(tab.get_by_text("Active fault · delay_shift")).to_be_visible()
    tab.get_by_role("button",name="Run simulation").click()
    tab.get_by_role("navigation").get_by_role("button",name="Drift Guardian").click()
    tab.get_by_role("button",name="Load shifted-regime example").click()
    expect(tab.get_by_text("Kernel · configured API",exact=True)).to_be_visible(timeout=10000)
    tab.get_by_role("button",name="Simulate wet clean").click()
    expect(tab.get_by_text("Live VM gate · PHYSICAL_METROLOGY_ONLY",exact=True)).to_be_visible(timeout=10000)
    tab.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
    tab.get_by_role("button",name="Load unit multi-loop example").click()
    expect(tab.get_by_text("Kernel · configured API",exact=False).last).to_be_visible(timeout=10000)
    tab.get_by_role("button",name="Simulate Feedforward + Shield").first.click()
    expect(tab.get_by_text("Kernel · configured API",exact=True).last).to_be_visible(timeout=10000)
    tab.reload()
    tab.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
    expect(tab.get_by_label("Case",exact=True)).to_have_value(case_id)
    expect(tab.get_by_role("region",name="Linked workspace audit")).to_be_visible()
    expect(tab.get_by_role("region",name="Linked workspace audit")).to_contain_text("crossLoop · completed")
    expect(tab.get_by_role("region",name="Case decision timeline")).to_be_visible()
    for name in ["Safety Shield", "Economic Twin", "Drift Guardian"]:
        tab.get_by_role("navigation").get_by_role("button",name=name).click()
        tab.get_by_role("button",name="Case timeline").click()
        expect(tab.get_by_role("region",name="Case decision timeline")).to_be_visible()
    original_cases = tab.evaluate("""(caseId) => {
      const key = "loop-doctor.cases.v1";
      const raw = localStorage.getItem(key);
      const cases = JSON.parse(raw || "[]");
      const review = cases.find(item => item.id === caseId);
      review.__concurrentEdit = true;
      localStorage.setItem(key, JSON.stringify(cases));
      return raw;
    }""",case_id)
    tab.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
    tab.get_by_role("button",name="Download Plant Case Bundle (JSON)").click()
    expect(tab.locator("main").get_by_role("alert")).to_contain_text("case changed or was removed")
    tab.evaluate("""(raw) => localStorage.setItem("loop-doctor.cases.v1", raw)""",original_cases)
    with tab.expect_download() as bundle_download:
        tab.get_by_role("button",name="Download Plant Case Bundle (JSON)").click()
    import json
    bundle_path=Path(bundle_download.value.path())
    bundle=json.loads(bundle_path.read_text())
    assert bundle["caseId"]==case_id
    all_workspaces=["crossLoop","drift","safety","economic"]
    assert all(bundle["workspaces"][name]["status"] in ("completed","inconclusive") for name in all_workspaces)
    assert bundle["workspaces"]["crossLoop"]["execution"]=="fastapi"
    expected_revision=os.environ.get("CONTROL_OS_BUILD_REVISION","unreleased")
    for name in all_workspaces:
        history=bundle["workspaces"][name]["result"]["history"]
        assert history, f"{name} Plant Case history is empty"
        assert all(event.get("engineRevision")==expected_revision for event in history), f"{name} history lost or mixed build revision: {[event.get('engineRevision') for event in history]}"
    for name in ["crossLoop","safety","economic"]:
        history=bundle["workspaces"][name]["result"]["history"]
        assert {event.get("execution") for event in history}>={"offline-kernel","fastapi"}, f"{name} history did not preserve both execution modes"
    assert any(event.get("result",{}).get("sampleCountBaseline") for event in bundle["workspaces"]["drift"]["result"]["history"]), "Drift Guardian comparability result was not linked to the same exported Plant Case"
    expect(tab.get_by_label("Import Plant Case Bundle JSON")).to_be_visible()
    tab.get_by_label("Observed relationship").select_option("unavailable")
    tab.get_by_label("Evidence source and event time").fill("Independent position tag was unavailable for this interval.")
    tab.get_by_label("Observation recorded by").fill("shift reviewer")
    tab.get_by_role("button",name="Record observation").click()
    expect(tab.get_by_role("region",name="Case decision timeline")).to_contain_text("Independent position tag was unavailable")
    tab.get_by_label("Import Plant Case Bundle JSON").set_input_files(str(bundle_path))
    expect(tab.get_by_label("Case",exact=True)).to_have_value(case_id)
    expect(tab.locator("main").get_by_text("already has different local review entries",exact=False)).to_be_visible()
    expect(tab.get_by_role("region",name="Case decision timeline")).to_contain_text("Independent position tag was unavailable")
    tab.evaluate("""(caseId) => {
      localStorage.removeItem("loop-doctor.cases.v1");
      localStorage.removeItem("control-os.case-workspaces.v1." + caseId);
      sessionStorage.removeItem("control-os.active-case.v1");
    }""",case_id)
    tab.reload()
    tab.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
    tab.evaluate("""() => {
      const original = Storage.prototype.setItem;
      window.__originalStorageSetItem = original;
      Storage.prototype.setItem = function(key,value) {
        if (key === "loop-doctor.cases.v1") throw new DOMException("quota", "QuotaExceededError");
        return original.call(this,key,value);
      };
    }""")
    tab.get_by_label("Import Plant Case Bundle JSON").set_input_files(str(bundle_path))
    expect(tab.locator("main").get_by_text("Browser storage is unavailable",exact=False)).to_be_visible()
    assert tab.evaluate("""(caseId) => [
      localStorage.getItem("loop-doctor.cases.v1"),
      localStorage.getItem("control-os.case-workspaces.v1." + caseId)
    ]""",case_id)==[None,None]
    tab.evaluate("""() => { Storage.prototype.setItem = window.__originalStorageSetItem; delete window.__originalStorageSetItem; }""")
    tab.evaluate("""({caseId, review, workspaces, workspaceEventOrder}) => {
      const caseKey = "loop-doctor.cases.v1";
      const historyKey = "control-os.case-workspaces.v1." + caseId;
      const tombstoneKey = "control-os.deleted-cases.v1." + caseId;
      const journalKey = "control-os.case-lifecycle-journal.v1." + caseId;
      const events = Object.values(workspaces).flatMap(record => record?.result?.history ?? []);
      const byId = new Map(events.map(event => [event.id, event]));
      const orderedEvents = workspaceEventOrder.map(id => byId.get(id)).filter(Boolean);
      localStorage.setItem(caseKey, JSON.stringify([review]));
      localStorage.setItem(historyKey, JSON.stringify(orderedEvents));
      localStorage.setItem(tombstoneKey, "deleted");
      localStorage.setItem(journalKey, JSON.stringify({
        version: 1, caseId, caseStorageKey: caseKey, state: "pending",
        entries: [
          { key: caseKey, before: null },
          { key: historyKey, before: null },
          { key: tombstoneKey, before: null },
        ],
      }));
    }""",{"caseId":case_id,"review":bundle["record"]["review"],"workspaces":bundle["workspaces"],"workspaceEventOrder":bundle["workspaceEventOrder"]})
    tab.reload()
    tab.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
    expect(tab.get_by_label("Case",exact=True)).to_have_value("")
    assert tab.evaluate("""(caseId) => [
      localStorage.getItem("loop-doctor.cases.v1"),
      localStorage.getItem("control-os.case-workspaces.v1." + caseId),
      localStorage.getItem("control-os.deleted-cases.v1." + caseId),
      localStorage.getItem("control-os.case-lifecycle-journal.v1." + caseId),
    ]""",case_id)==[None,None,None,None]
    tab.evaluate("""() => {
      const original = Storage.prototype.setItem;
      window.__originalStorageSetItem = original;
      Storage.prototype.setItem = function(key,value) {
        if (key.startsWith("control-os.case-lifecycle-journal.v1.")) throw new DOMException("quota", "QuotaExceededError");
        return original.call(this,key,value);
      };
    }""")
    tab.get_by_label("Import Plant Case Bundle JSON").set_input_files(str(bundle_path))
    expect(tab.locator("main").get_by_text("quota",exact=False)).to_be_visible()
    assert tab.evaluate("""(caseId) => [
      localStorage.getItem("loop-doctor.cases.v1"),
      localStorage.getItem("control-os.case-workspaces.v1." + caseId),
      localStorage.getItem("control-os.deleted-cases.v1." + caseId),
    ]""",case_id)==[None,None,None]
    tab.evaluate("""() => { Storage.prototype.setItem = window.__originalStorageSetItem; delete window.__originalStorageSetItem; }""")
    tab.get_by_label("Import Plant Case Bundle JSON").set_input_files(str(bundle_path))
    expect(tab.get_by_label("Case",exact=True)).to_have_value(case_id)
    tab.evaluate("""() => { localStorage.clear(); sessionStorage.clear(); }""")
    tab.goto(web_origin+"/pilot.html",wait_until="domcontentloaded")
    expect(tab.get_by_role("heading",name="Loop Doctor shadow pilot")).to_be_visible(timeout=15000)
    tab.goto(web_origin+"/learn.html",wait_until="domcontentloaded")
    expect(tab.get_by_role("heading",name="Sixteen control engineering units")).to_be_visible(timeout=15000)
    tab.goto(web_origin+"/learn/practical-pid-anti-windup.html",wait_until="domcontentloaded")
    expect(tab.get_by_role("tab",name="Layer 1 · Everyday Words")).to_be_visible(timeout=15000)
    tab.get_by_role("tab",name="Layer 2 · Analogy & Transfer Puzzle").click()
    expect(tab.get_by_text("ACTIVE TRANSFER PUZZLE")).to_be_visible(timeout=10000)
    tab.get_by_role("tab",name="Layer 3 · Formal Terms, Survey & Lab").click()
    expect(tab.get_by_text("Anchored technical terms")).to_be_visible(timeout=10000)
    tab.goto(web_origin+"/projects.html",wait_until="domcontentloaded")
    expect(tab.get_by_role("heading",name="Sixteen executable control projects")).to_be_visible(timeout=15000)
    tab.goto(web_origin+"/atlas.html",wait_until="domcontentloaded")
    expect(tab.get_by_role("heading",name="Every control problem bottoms out")).to_be_visible(timeout=15000)
    tab.goto(web_origin+"/whitepaper.html",wait_until="domcontentloaded")
    expect(tab.get_by_role("heading",name="Why Control Systems Fail — And How Physical Limits Explain Every Fix")).to_be_visible(timeout=15000)
    tab.goto(web_origin+"/deck.html",wait_until="domcontentloaded")
    expect(tab.get_by_role("heading",name="Automatic Controllers Fail When People Tune Numbers Before Finding the Blocking Physical Limit").first).to_be_visible(timeout=15000)
    tab.get_by_role("button",name="Next →").click()
    expect(tab.get_by_role("heading",name="Classroom Math, Software Models, and Plant Floors Break Apart on Real Hardware").first).to_be_visible(timeout=10000)
    tab.goto(web_origin+"/assessment.html",wait_until="domcontentloaded")
    expect(tab.get_by_role("heading",name="Can you diagnose unseen plant failures down to the physical limit?")).to_be_visible(timeout=15000)
    tab.get_by_role("button",name="Missing test movement — the controller hid the real tank",exact=False).click()
    expect(tab.get_by_text("Correct physical limit",exact=True)).to_be_visible(timeout=10000)
    tab.goto(web_origin+"/api-reference.html",wait_until="domcontentloaded")
    expect(tab.get_by_role("heading",name="Every endpoint is read-only toward the plant — zero actuation routes exist.")).to_be_visible(timeout=15000)
    tab.get_by_label("Filter API endpoints").fill("shift-handover")
    expect(tab.get_by_text("/api/v1/ingest/shift-handover",exact=True)).to_be_visible(timeout=10000)
    assert not errors,errors
    print("Live simulation, contingency and confidence gate passed",flush=True)
