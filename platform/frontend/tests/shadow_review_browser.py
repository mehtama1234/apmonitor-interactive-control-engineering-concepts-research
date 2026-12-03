"""Run against the frontend production export with Python Playwright and Chromium."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from pathlib import Path
import os
import sys
pilot = "--pilot" in sys.argv
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(root/"out")))
Thread(target=server.serve_forever,daemon=True).start()
base=root/"public/examples/loop-doctor"
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE"),headless=True)
        page=browser.new_page()
        page.set_default_timeout(60000)
        errors=[];external_posts=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("request",lambda r:external_posts.append(r.post_data or "") if r.method=="POST" else None)
        page.route("http://localhost:8000/**",lambda r:r.abort())
        page.goto("http://127.0.0.1:"+str(server.server_port) + ("/pilot.html" if pilot else "/"),wait_until="domcontentloaded")
        def open_view():
            if pilot:
                expect(page.get_by_role("heading",name="Loop Doctor shadow pilot")).to_be_visible()
                return
            page.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
            expect(page.get_by_role("heading",name="Loop review")).to_be_visible()
        open_view()
        if pilot:
            expect(page.locator(".fleet-cell")).to_have_count(0)
            expect(page.get_by_role("button",name="Load example baseline")).to_have_count(0)
            expect(page.get_by_label("Shadow evaluation",exact=False)).to_be_checked()
            expect(page.get_by_label("Shadow evaluation",exact=False)).to_be_disabled()
        else:
            expect(page.locator(".fleet-cell")).to_have_count(120)
            page.get_by_label("Filter by diagnosis").select_option("saturated")
            expect(page.locator(".fleet-cell")).to_have_count(20)
            page.get_by_role("button",name="SIM-009 saturated").click()
            expect(page.get_by_text("SIM-009 · saturated",exact=True)).to_be_visible()
            page.get_by_label("Shadow evaluation",exact=False).check()
        raw=(base/"baseline.csv").read_text().replace(",pv,sp,",",PT204.VALUE,PC204.TARGET,")
        page.get_by_label("Upload baseline CSV").set_input_files(dict(name="historian.csv",mimeType="text/csv",buffer=raw.encode()))
        page.locator(".signal-map label").filter(has_text="Process value").locator("select").select_option("PT204.VALUE")
        page.locator(".signal-map label").filter(has_text="Setpoint *").locator("select").select_option("PC204.TARGET")
        page.get_by_label("Process value and setpoint unit").fill("kPa")
        print("CSV imported and columns mapped",flush=True)
        page.get_by_label("Production-rate unit").fill("t/h")
        page.get_by_role("button",name="Open case").click()
        expect(page.get_by_label("Reviewer", exact=True)).to_be_visible()
        expect(page.get_by_role("heading",name="Competing explanations")).to_have_count(0)
        expect(page.get_by_role("button",name="Download case record")).to_have_count(0)
        expect(page.get_by_role("button",name="Download shift handoff")).to_have_count(0)
        page.reload(wait_until="domcontentloaded");open_view()
        expect(page.get_by_role("heading",name="Suggested next action")).to_have_count(0)
        page.get_by_label("Reopen baseline trend").set_input_files(dict(name="renamed.csv",mimeType="text/csv",buffer=raw.encode()))
        expect(page.get_by_text("Verified original export",exact=False)).to_be_visible()
        page.get_by_label("Trend channels").select_option("command")
        expect(page.get_by_role("img",name="Controller output across the recording")).to_be_visible()
        expect(page.get_by_role("img",name="Process value and setpoint across the recording")).to_be_visible()
        page.get_by_label("Trend channels").select_option("travel")
        chart=page.get_by_role("img",name="Selected output and measured travel across the recording")
        expect(chart).to_be_visible()
        assert any("L" in path.get_attribute("d") for path in chart.locator("path").all())
        expect(page.get_by_role("heading",name="Suggested next action")).to_have_count(0)
        page.get_by_label("Reopen baseline trend").set_input_files(dict(name="different.csv",mimeType="text/csv",buffer=(raw+"\\n").encode()))
        expect(page.get_by_text("This file differs",exact=False)).to_be_visible()
        expect(chart).to_have_count(0)
        page.get_by_label("Reviewer", exact=True).fill("Shift engineer")
        page.get_by_label("Your independent first check").fill("Review upstream pressure first.")
        page.get_by_role("button",name="Record and reveal recommendation").click()
        expect(page.get_by_role("heading",name="Competing explanations")).to_be_visible()
        expect(page.get_by_text("Request a positioner review",exact=False)).to_be_visible()
        page.get_by_label("Observed relationship").select_option("travel-followed")
        page.get_by_label("Evidence source and event time").fill("Test overlay, samples 1 to 80, independent travel tracks selected output.")
        page.get_by_label("Observation recorded by").fill("Second reviewer")
        page.get_by_role("button",name="Record observation").click()
        expect(page.get_by_text("Deprioritize sticking",exact=False)).to_be_visible()
        page.reload(wait_until="domcontentloaded");open_view()
        expect(page.get_by_text("Deprioritize sticking",exact=False)).to_be_visible()
        page.get_by_label("Observed relationship").select_option("feedback-disagreed")
        page.get_by_label("Evidence source and event time").fill("Test observation from an independent gauge for the same window.")
        page.get_by_label("Observation recorded by").fill("Second reviewer")
        page.get_by_role("button",name="Record observation").click()
        expect(page.get_by_text("The feedback points disagree",exact=False)).to_be_visible()
        page.get_by_label("Action owner").fill("Shift engineer")
        page.get_by_label("Finding or operator correction").fill("Verified lag in the example valve.")
        page.get_by_label("Action actually taken").fill("Reviewed the positioner with maintenance.")
        page.get_by_label("Action timestamp").fill("2026-01-01T12:00:00Z")
        page.get_by_role("button",name="Record action").click()
        expect(page.get_by_role("heading",name="Outcome · Awaiting follow-up")).to_be_visible()
        page.reload(wait_until="domcontentloaded");open_view()
        wrong=(base/"follow-up.csv").read_text().replace(",80,A,GOOD",",40,B,GOOD")
        page.get_by_label("Upload follow-up CSV").set_input_files(dict(name="other-grade.csv",mimeType="text/csv",buffer=wrong.encode()))
        page.get_by_role("button",name="Evaluate outcome").click()
        expect(page.get_by_role("heading",name="Outcome · Inconclusive")).to_be_visible()
        if pilot:
            page.get_by_label("Upload follow-up CSV").set_input_files(str(base/"follow-up.csv"))
        else:
            page.get_by_role("button",name="Load example follow-up").click()
        page.get_by_label("Follow-up observation").fill("Synthetic comparable run")
        page.get_by_role("button",name="Evaluate outcome").click()
        expect(page.get_by_role("heading",name="Outcome · Improved")).to_be_visible()
        with page.expect_download() as dl:page.get_by_role("button",name="Download case record").click()
        import json
        d=json.loads(Path(dl.value.path()).read_text())
        assert d["shadow"]["independent"]["firstCheck"]=="Review upstream pressure first." and d["shadow"]["frozenAt"]<=d["shadow"]["independent"]["recordedAt"]
        assert d["shadow"]["independent"]["activeSeconds"] > 0
        assert d["findings"][0]["observation"]=="travel-followed" and d["findings"][0]["reviewer"]=="Second reviewer"
        assert d["findings"][1]["observation"]=="feedback-disagreed" and "reconcile" in d["findings"][1]["interpretation"]
        assert d["action"]["owner"]=="Shift engineer" and len(d["checks"])==2
        assert d["checks"][0]["outcome"]["status"]=="Inconclusive" and 74.9<d["checks"][1]["outcome"]["change"]<75.1
        assert d["baseline"]["mapping"]["pv"]=="PT204.VALUE" and len(d["baseline"]["sha256"])==64
        with page.expect_download() as handoff:
            page.get_by_role("button",name="Download shift handoff").click()
        note=Path(handoff.value.path()).read_text(encoding="utf-8")
        for expected in [d["id"], d["baseline"]["sha256"], d["action"]["taken"],
                         d["advice"]["action"], "Review upstream pressure first.",
                         "Deprioritize sticking", "The feedback points disagree", "Operating constraints", "Historical replay", "Inconclusive", "75.0%"]:
            assert expected in note, expected
        if pilot:
            page.get_by_label("Case",exact=True).select_option("")
            trend="Time,PV,SP,OP\n"+"\n".join(f"{i},{50+i%4 if 10<=i<50 else 1000},50,{i}" for i in range(100))
            sparse=dict(name="sparse.csv",mimeType="text/csv",buffer=trend.encode())
            page.get_by_label("Upload baseline CSV").set_input_files(sparse)
            page.get_by_label("First sample (inclusive)").fill("11")
            page.get_by_label("Last sample (inclusive)").fill("50")
            page.get_by_role("button",name="Open case").click()
            expect(page.get_by_label("Reviewer",exact=True)).to_be_visible()
            page.get_by_label("Reopen baseline trend").set_input_files(sparse)
            expect(page.get_by_text("Verified original export",exact=False)).to_contain_text("11–50")
            expect(page.get_by_role("option",name="Selected output and measured travel (%)")).to_be_disabled()
            page.get_by_label("Trend channels").select_option("command")
            expect(page.locator("figcaption").filter(has_text="PV (teal)")).to_contain_text("range 50 to 53")
            expect(page.locator("figcaption").filter(has_text="OP (teal)")).to_contain_text("range 10 to 49")
        assert not any("PIC-204" in x or "PT204.VALUE" in x for x in external_posts)
        assert not errors,errors
        browser.close()
        print("PASS: real CSV upload, custom mapping, competing causes, action, reload, inconclusive and improved follow-ups, local download; no case data posted.")
finally: server.shutdown();server.server_close()
