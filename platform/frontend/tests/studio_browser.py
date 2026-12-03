import os, socket, subprocess, sys, time, urllib.request
from pathlib import Path
from contextlib import ExitStack
from playwright.sync_api import sync_playwright, expect
repo=Path(__file__).resolve().parents[3]
backend=repo/"platform/backend"
out=repo/"platform/frontend/out"
assert (out/"index.html").is_file()
def ready(url):
    for _ in range(180):
        try:
            with urllib.request.urlopen(url,timeout=1): return
        except OSError:time.sleep(.25)
    raise RuntimeError(url)
# The production build uses these two origins for HTTP, CORS and WebSockets.
web_port, api_port = 3000, 8000
for port in (web_port, api_port):
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", port))
with ExitStack() as cleanup:
    def service(args,cwd):
        child=subprocess.Popen(args,cwd=cwd,stdout=subprocess.DEVNULL,stderr=sys.stderr)
        cleanup.callback(lambda:(child.terminate(),child.wait(timeout=10)))
        return child
    service([sys.executable,"-m","http.server",str(web_port),"--bind","127.0.0.1"],out)
    ready(f"http://127.0.0.1:{web_port}")
    pw=cleanup.enter_context(sync_playwright())
    browser=pw.chromium.launch(headless=True, executable_path=os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE"))
    cleanup.callback(browser.close)
    tab=browser.new_page()
    errors=[]
    tab.on("pageerror", lambda e:errors.append(str(e)))
    tab.goto("http://127.0.0.1:3000",wait_until="domcontentloaded")
    expect(tab.get_by_role("button",name="Reconnect")).to_be_visible(timeout=20000)
    for name in ["Loop Doctor","Safety Shield","Economic Twin","Drift Guardian","First Principles & Findings"]:
        tab.get_by_role("navigation").get_by_role("button",name=name).click()
        expect(tab.get_by_role("heading",name=name,exact=True)).to_be_visible()
        expect(tab.locator(".plot").first).to_be_visible(timeout=15000)
    tab.get_by_role("button",name="Why ladder").click()
    expect(tab.get_by_role("heading",name="Disproof test")).to_be_visible()
    tab.get_by_role("button",name="Close").click()
    print("Offline overview, four workspaces, findings, charts and drawer passed",flush=True)
    service([os.environ.get("CONTROL_OS_BACKEND_PYTHON", sys.executable),"-m","uvicorn","app.main:app","--host","127.0.0.1","--port",str(api_port)],backend)
    ready(f"http://127.0.0.1:{api_port}/api/v1/health")
    tab.reload()
    tab.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
    expect(tab.get_by_text("Diagnosis API · 120 simulated loops")).to_be_visible(timeout=20000)
    tab.get_by_role("navigation").get_by_role("button",name="Economic Twin").click()
    tab.get_by_role("button",name="Simulate generator trip").click(timeout=20000)
    expect(tab.get_by_text("Active fault · generator_trip")).to_be_visible()
    tab.get_by_role("button",name="Simulate delay shift").click()
    expect(tab.get_by_text("Active fault · delay_shift")).to_be_visible()
    tab.get_by_role("button",name="Run simulation").click()
    tab.get_by_role("navigation").get_by_role("button",name="Drift Guardian").click()
    tab.get_by_role("button",name="Simulate wet clean").click()
    expect(tab.get_by_text("PHYSICAL_METROLOGY_ONLY",exact=True)).to_be_visible()
    assert not errors,errors
    print("Live simulation, contingency and confidence gate passed",flush=True)
