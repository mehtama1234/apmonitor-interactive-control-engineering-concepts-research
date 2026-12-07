"""Run against the frontend production export with Python Playwright and Chromium."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from pathlib import Path
import hashlib
import csv
import re
import json
import os
import shutil
import subprocess
import sys
import tempfile
import datetime
pilot = "--pilot" in sys.argv
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/"tests"))
from freeze_shadow_protocol import preflight
from score_shadow_reviews import ENROLLMENT_FIELDS, FIELDS

def run_study_audit_package(case_id,bundle,bundle_path,study_row,review,source_contents):
    with tempfile.TemporaryDirectory(prefix="control-os-browser-study-audit-") as temporary:
        directory=Path(temporary)
        protocol_template=root/"tests/benchmarks/shadow-review-preregistration-template.md"
        protocol=directory/"protocol.md"
        content=protocol_template.read_text(encoding="utf-8").replace("[ ]","[x]")
        content=re.sub(r"\[(?![ xX]\])([^\]\n]+)\](?!\()","reviewed synthetic fixture",content)
        protocol.write_text(content,encoding="utf-8")
        freeze=preflight(protocol,protocol_template,root/"tests/score_shadow_reviews.py")
        frozen_at=datetime.datetime.fromisoformat(review["shadow"]["frozenAt"].replace("Z","+00:00"))-datetime.timedelta(minutes=1)
        freeze["frozen_at_utc"]=frozen_at.isoformat()
        freeze_path=directory/"protocol-freeze.json"
        freeze_path.write_text(json.dumps(freeze),encoding="utf-8")

        row=dict(study_row)
        row["judgment"]="unresolved"
        row["adjudicator"]="synthetic browser fixture; not a field adjudication"
        exposure_path=directory/"exposures.csv"
        with exposure_path.open("w",newline="",encoding="utf-8") as stream:
            writer=csv.DictWriter(stream,fieldnames=FIELDS)
            writer.writeheader();writer.writerow(row)
        enrollment_path=directory/"enrollment.csv"
        enrollment_row={
            "case":case_id,"unit":"synthetic-unit","event_shift":"day",
            "screened_at":review["shadow"]["frozenAt"],"enrolled_at":review["shadow"]["independent"]["startedAt"],
            "eligibility":"eligible","enrollment_status":"enrolled","withdrawal_reason":"","withdrawn_at":"",
            "withdrawal_data_use":"not_applicable","dispute_status":"none","dispute_ref":"",
            "followup_status":"non-comparable","adverse_event_status":"none","adverse_review_status":"no_issue",
        }
        with enrollment_path.open("w",newline="",encoding="utf-8") as stream:
            writer=csv.DictWriter(stream,fieldnames=ENROLLMENT_FIELDS)
            writer.writeheader();writer.writerow(enrollment_row)

        cases=directory/"cases";cases.mkdir()
        bundle_copy=cases/(case_id+".json")
        shutil.copyfile(bundle_path,bundle_copy)
        source_by_hash={hashlib.sha256(contents.encode("utf-8")).hexdigest():contents for contents in source_contents}
        source_map_path=directory/"source-map.csv"
        with source_map_path.open("w",newline="",encoding="utf-8") as stream:
            writer=csv.writer(stream);writer.writerow(["case","source_id","path"])
            for source in bundle["sources"]:
                contents=source_by_hash.get(source["sha256"].lower())
                assert contents is not None, f"Study audit source missing for {source['id']}"
                source_path=directory/(source["sha256"]+".csv")
                source_path.write_bytes(contents.encode("utf-8"))
                writer.writerow([case_id,source["id"],source_path])
        package_path=directory/"study-audit.zip"
        command=[sys.executable,str(root/"tools/study-audit-package.py"),"pack",str(exposure_path),
                 "--enrollment",str(enrollment_path),"--case-bundles",str(cases),"--protocol",str(protocol),
                 "--protocol-freeze",str(freeze_path),"--source-map",str(source_map_path),"--output",str(package_path)]
        packed=subprocess.run(command,cwd=root.parents[1],capture_output=True,text=True,check=False)
        assert packed.returncode in (0,2), packed.stderr or packed.stdout
        verified=subprocess.run([sys.executable,str(root/"tools/study-audit-package.py"),"verify",str(package_path)],
                                cwd=root.parents[1],capture_output=True,text=True,check=False)
        assert verified.returncode in (0,2), verified.stderr or verified.stdout
        report=json.loads(verified.stdout)
        assert report["screened"]==1 and report["enrolled"]==1
        assert report["scoring"]["paired"]==0 and report["scoring"]["unpaired_case_ids"]==[case_id]
        assert report["plant_case_audit"]["all_registered_source_bytes_verified"] is True
        assert report["approval_authenticated"] is False
        return report

def run_bundle_audit(bundle_path,bundle,source_contents):
    by_hash={hashlib.sha256(content.encode()).hexdigest():content for content in source_contents}
    command=["node","--experimental-strip-types",str(root/"tools/verify-plant-case.mjs"),str(bundle_path)]
    with tempfile.TemporaryDirectory(prefix="plant-case-browser-audit-") as directory:
        for source in bundle["sources"]:
            content=by_hash.get(source["sha256"].lower())
            assert content is not None, f"No original CSV supplied for {source['id']}"
            source_path=Path(directory)/(source["sha256"]+".csv")
            source_path.write_text(content,encoding="utf-8")
            command.extend(["--source",f"{source['id']}={source_path}"])
        result=subprocess.run(command,cwd=root,capture_output=True,text=True,check=False)
        assert result.returncode==0, result.stderr+result.stdout
        return json.loads(result.stdout)

def run_history_audit(history_path,history,source_contents):
    by_hash={hashlib.sha256(content.encode()).hexdigest():content for content in source_contents}
    command=["node","--experimental-strip-types",str(root/"tools/verify-plant-case-history.mjs"),str(history_path)]
    with tempfile.TemporaryDirectory(prefix="plant-case-history-browser-audit-") as directory:
        for revision in history["revisions"]:
            for source in revision["bundle"]["sources"]:
                content=by_hash.get(source["sha256"].lower())
                assert content is not None, f"No original CSV supplied for revision {revision['sequence']} source {source['id']}"
                source_path=Path(directory)/(source["sha256"]+".csv")
                if not source_path.exists(): source_path.write_text(content,encoding="utf-8")
                command.extend(["--source",f"{revision['sequence']}:{source['id']}={source_path}"])
        result=subprocess.run(command,cwd=root,capture_output=True,text=True,check=False)
        assert result.returncode in (0,2), result.stderr+result.stdout
        report=json.loads(result.stdout)
        assert report["history"]["status"]=="verified"
        return report

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(root/"out")))
Thread(target=server.serve_forever,daemon=True).start()
base=root/"public/examples/loop-doctor"
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE") or shutil.which("chromium"),headless=True)
        page=browser.new_page()
        page.set_default_timeout(60000)
        errors=[];external_posts=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("request",lambda r:external_posts.append(r.post_data or "") if r.method=="POST" else None)
        page.route("http://localhost:8000/**",lambda r:r.abort())
        page.goto("http://127.0.0.1:"+str(server.server_port) + ("/pilot.html" if pilot else "/studio.html"),wait_until="domcontentloaded")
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
        page.get_by_role("button",name="Pause active timer").click()
        page.wait_for_timeout(2100)
        page.get_by_role("button",name="Resume active timer").click()
        page.get_by_label("Reviewer", exact=True).fill("Shift engineer")
        page.get_by_label("Shift or crew during review").fill("night")
        page.get_by_label("Your independent first check").fill("Review upstream pressure first.")
        page.get_by_role("button",name="Record and reveal recommendation").click()
        expect(page.get_by_role("heading",name="Competing explanations")).to_be_visible()
        if not pilot:
            expect(page.get_by_role("button",name="Record or download Plant Case revision history (JSON)")).to_have_count(0)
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
        target=page.get_by_label("Target reduction in mean absolute tracking error (%)")
        expect(target).to_have_value("")
        target.fill("20")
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
        if not pilot:
            comparable_csv=(base/"follow-up.csv").read_bytes().decode("utf-8")
            page.get_by_role("navigation").get_by_role("button",name="Drift Guardian").click()
            page.get_by_label("Baseline CSV").set_input_files(dict(name="historian-baseline.csv",mimeType="text/csv",buffer=raw.encode()))
            page.get_by_label("Current CSV").set_input_files(dict(name="historian-follow-up.csv",mimeType="text/csv",buffer=comparable_csv.encode()))
            expect(page.get_by_text("Comparable · No (Non-comparable)",exact=True)).to_be_visible()
            page.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
            page.get_by_role("button",name="Load unit multi-loop example").click()
            expect(page.get_by_text("Kernel · offline TypeScript",exact=False).last).to_be_visible()
            page.get_by_role("navigation").get_by_role("button",name="Safety Shield").click()
            page.get_by_role("button",name="Reset pressure-surge example").click()
            expect(page.get_by_text("Kernel · offline TypeScript",exact=True)).to_be_visible()
            page.get_by_role("navigation").get_by_role("button",name="Economic Twin").click()
            page.get_by_role("button",name="Reset 24h TOU tariff").click()
            expect(page.get_by_text("Kernel · offline TypeScript",exact=True)).to_be_visible()
            page.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
            page.get_by_label("Upload follow-up CSV").set_input_files(
                dict(name="historian-follow-up.csv",mimeType="text/csv",buffer=comparable_csv.encode()))
            page.get_by_role("button",name="Evaluate outcome").click()
            expect(page.get_by_role("heading",name="Outcome · Inconclusive")).to_be_visible()
            expect(page.get_by_text("Non-comparable; outcome gated to Inconclusive",exact=False)).to_be_visible()
            page.get_by_label("Upload follow-up CSV").set_input_files(
                dict(name="historian-follow-up.csv",mimeType="text/csv",buffer=comparable_csv.encode()))
            page.get_by_role("button",name="Evaluate outcome").click()
            expect(page.locator("main").get_by_role("alert")).to_contain_text(
                "This follow-up and its current comparability evidence are already recorded")
        with page.expect_download() as dl:page.get_by_role("button",name="Download case record").click()
        d=json.loads(Path(dl.value.path()).read_text())
        event_kinds=[event["kind"] for event in d["events"]]
        assert event_kinds.count("observation_recorded")==2
        expected_followups=2 if pilot else 3
        assert "independent_check" in event_kinds and "action_recorded" in event_kinds and event_kinds.count("followup_recorded")==expected_followups
        assert d["shadow"]["independent"]["firstCheck"]=="Review upstream pressure first." and d["shadow"]["frozenAt"]<=d["shadow"]["independent"]["recordedAt"]
        assert d["shadow"]["independent"]["reviewerShift"]=="night"
        assert d["shadow"]["independent"]["activeSeconds"] > 0
        assert d["shadow"]["independent"]["elapsedSeconds"] >= d["shadow"]["independent"]["activeSeconds"]
        assert d["shadow"]["independent"]["elapsedSeconds"] > d["shadow"]["independent"]["activeSeconds"]
        assert d["shadow"]["independent"]["startedAt"] <= d["shadow"]["independent"]["recordedAt"]
        with page.expect_download() as study_download:
            page.get_by_role("button",name="Download unaided exposure row (CSV)").click()
        study_rows=list(csv.DictReader(Path(study_download.value.path()).open(encoding="utf-8")))
        assert len(study_rows)==1 and study_rows[0]["elapsed_seconds"] and study_rows[0]["active_seconds"]
        assert study_rows[0]["case"]==d["id"]
        assert study_rows[0]["arm"]=="unaided" and study_rows[0]["judgment"]==""
        assert study_rows[0]["evidence_ref"]==f"{d['baseline']['name']} (sha256:{d['baseline']['sha256']})"
        assert len(study_rows[0]["exposure_basis_sha256"])==64
        assert study_rows[0]["started_at"]==d["shadow"]["independent"]["startedAt"]
        assert study_rows[0]["reviewer_shift"]=="night"
        assert d["findings"][0]["observation"]=="travel-followed" and d["findings"][0]["reviewer"]=="Second reviewer"
        assert d["findings"][1]["observation"]=="feedback-disagreed" and "reconcile" in d["findings"][1]["interpretation"]
        assert d["action"]["owner"]=="Shift engineer" and len(d["checks"])==expected_followups
        assert d["checks"][0]["outcome"]["status"]=="Inconclusive"
        assert d["checks"][1]["outcome"]["status"]=="Improved" and 74.9<d["checks"][1]["outcome"]["change"]<75.1
        if not pilot:
            assert d["checks"][-1]["outcome"]["status"]=="Inconclusive"
            assert d["action"]["taken"]=="Reviewed the positioner with maintenance."
            assert d["shadow"]["independent"]["firstCheck"]=="Review upstream pressure first."
        assert d["baseline"]["mapping"]["pv"]=="PT204.VALUE" and len(d["baseline"]["sha256"])==64
        with page.expect_download() as bundle_download:
            page.get_by_role("button",name="Download Plant Case Bundle (JSON)").click()
        shadow_bundle_path=Path(bundle_download.value.path())
        bundle=json.loads(shadow_bundle_path.read_text())
        assert bundle["schema"]=="control-os.plant-case.v1"
        assert bundle["caseId"]==d["id"] and len(bundle["bundleSha256"])==64
        assert bundle["sources"][0]["sha256"]==d["baseline"]["sha256"]
        if pilot:
            assert all(bundle["workspaces"][name]["status"]=="not_run" for name in ["crossLoop","safety","economic","drift"])
        else:
            all_workspaces=["crossLoop","drift","safety","economic"]
            assert all(bundle["workspaces"][name]["status"] in ("completed","inconclusive") for name in all_workspaces)
            assert all(bundle["workspaces"][name]["result"]["history"] for name in all_workspaces)
            workspace_events=[event for name in all_workspaces for event in bundle["workspaces"][name]["result"]["history"]]
            expected_revision=os.environ.get("CONTROL_OS_BUILD_REVISION","unreleased")
            assert all(event["execution"]=="offline-kernel" and event["engineRevision"]==expected_revision
                       for event in workspace_events)
            assert len(bundle["workspaceEventOrder"])==len(workspace_events)
            assert set(bundle["workspaceEventOrder"])=={event["id"] for event in workspace_events}
        comparable_csv=(base/"follow-up.csv").read_bytes().decode("utf-8")
        audit_sources=[raw,wrong,comparable_csv]
        if not pilot: audit_sources.append((base/"unit-multi-loop.csv").read_bytes().decode("utf-8"))
        bundle_audit=run_bundle_audit(shadow_bundle_path,bundle,audit_sources)
        assert bundle_audit["status"]=="verified"
        assert bundle_audit["windowReconstruction"]["status"]=="verified"
        assert all(check["status"]=="verified" for check in bundle_audit["windowReconstruction"]["checks"])
        if not pilot:
            study_report=run_study_audit_package(d["id"],bundle,shadow_bundle_path,study_rows[0],
                                                bundle["record"]["review"],audit_sources)
            assert study_report["scoring"]["followup_status"]["non-comparable"]==1
            assert study_report["scoring"]["enrolled_eligible_denominator"]==1
            assert study_report["scoring"]["submitted_exposure_count"]==1
            assert study_report["scoring"]["prospective_scored_exposure_count"]==0
            assert study_report["scoring"]["prospective_excluded_exposures"]==[
                {"case":d["id"],"arm":"unaided","judgment":"unresolved","reason":"historical_action_precedes_independent_review"}]
            assert study_report["plant_case_audit"]["cases"][0]["prospective_exclusion_reason"]=="historical_action_precedes_independent_review"
            assert study_report["plant_case_audit"]["cases"][0]["source_bytes"]=="verified"
            print("Synthetic study audit retained the enrolled case and excluded its retrospective exposure; no partner approval or field result claimed.",flush=True)
        with page.expect_download() as bundle_handoff:
            page.get_by_role("button",name="Download Plant Case Handoff (TXT)").click()
        handoff_text=Path(bundle_handoff.value.path()).read_text(encoding="utf-8")
        assert bundle["bundleSha256"] in handoff_text and d["id"] in handoff_text
        with page.expect_download() as handoff:
            page.get_by_role("button",name="Download shift handoff").click()
        note=Path(handoff.value.path()).read_text(encoding="utf-8")
        for expected in [d["id"], d["baseline"]["sha256"], d["action"]["taken"],
                         d["advice"]["action"], "Review upstream pressure first.",
                         "Deprioritize sticking", "The feedback points disagree", "Operating constraints", "Historical replay", "Inconclusive", "75.0%"]:
            assert expected in note, expected
        if not pilot:
            page.get_by_label("Import Plant Case Bundle JSON").set_input_files(str(shadow_bundle_path))
            expect(page.get_by_text("Shadow-evaluation records are governed by their study protocol",exact=False)).to_be_visible()
            page.get_by_label("Case",exact=True).select_option("")
            page.get_by_label("Shadow evaluation",exact=False).uncheck()
            baseline_rows=["time,loop,PT204.VALUE,PC204.TARGET"]
            current_rows=["time,loop,PT204.VALUE,PC204.TARGET"]
            for t in range(48):
                wave=__import__("math").sin(t*0.31)
                baseline_rows.append(f"2026-01-01T00:{t//12:02d}:{(t%12)*5:02d}Z,PIC-204,{70+wave:.4f},100")
                current_rows.append(f"2026-01-02T00:{t//12:02d}:{(t%12)*5:02d}Z,PIC-204,{90+0.5*wave:.4f},100")
            baseline_case="\n".join(baseline_rows)+"\n"
            current_case="\n".join(current_rows)+"\n"
            page.get_by_label("Upload baseline CSV").set_input_files(dict(name="shifted-baseline.csv",mimeType="text/csv",buffer=baseline_case.encode()))
            page.locator(".signal-map label").filter(has_text="Process value").locator("select").select_option("PT204.VALUE")
            page.locator(".signal-map label").filter(has_text="Setpoint *").locator("select").select_option("PC204.TARGET")
            page.get_by_label("Process value and setpoint unit").fill("kPa")
            page.get_by_role("button",name="Open case").click()
            expect(page.get_by_role("heading",name="Competing explanations")).to_be_visible()
            second_case_id=page.get_by_label("Case",exact=True).input_value()
            assert second_case_id and second_case_id!=d["id"]
            page.get_by_label("Observed relationship").select_option("feedback-disagreed")
            page.get_by_label("Evidence source and event time").fill("Independent gauge disagreed with the recorded feedback window.")
            page.get_by_label("Observation recorded by").fill("Shift operator")
            page.get_by_role("button",name="Record observation").click()
            expect(page.get_by_text("The feedback points disagree",exact=False)).to_be_visible()
            page.get_by_label("Action owner").fill("Shift engineer")
            page.get_by_label("Finding or operator correction").fill("PV and setpoint moved together between runs.")
            page.get_by_label("Action actually taken").fill("Reviewed the setpoint and operating regime.")
            page.get_by_label("Action timestamp").fill("2026-01-03T00:00:00Z")
            target=page.get_by_label("Target reduction in mean absolute tracking error (%)")
            expect(target).to_have_value("")
            target.fill("20")
            page.get_by_role("button",name="Record action").click()
            expect(page.get_by_role("heading",name="Outcome · Awaiting follow-up")).to_be_visible()
            with page.expect_download() as initial_revision_download:
                page.get_by_role("button",name="Record or download Plant Case revision history (JSON)").click()
            revision_path=Path(initial_revision_download.value.path())
            initial_revision=json.loads(revision_path.read_text(encoding="utf-8"))
            assert initial_revision["schema"]=="control-os.plant-case-history.v1"
            assert len(initial_revision["revisions"])==1
            assert initial_revision["revisions"][0]["change"]["actorRole"]=="unattributed"
            assert "authenticated authorship are unavailable" in initial_revision["revisions"][0]["change"]["reason"]
            page.get_by_role("navigation").get_by_role("button",name="Drift Guardian").click()
            page.get_by_label("Baseline CSV").set_input_files(dict(name="shifted-baseline.csv",mimeType="text/csv",buffer=baseline_case.encode()))
            page.get_by_label("Current CSV").set_input_files(dict(name="shifted-current.csv",mimeType="text/csv",buffer=current_case.encode()))
            expect(page.get_by_text("Comparable · No (Non-comparable)",exact=True)).to_be_visible()
            page.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
            page.get_by_role("button",name="Load unit multi-loop example").click()
            expect(page.get_by_text("Kernel · offline TypeScript",exact=False).last).to_be_visible()
            page.get_by_role("navigation").get_by_role("button",name="Safety Shield").click()
            page.get_by_role("button",name="Reset pressure-surge example").click()
            expect(page.get_by_text("Kernel · offline TypeScript",exact=True)).to_be_visible()
            page.get_by_role("navigation").get_by_role("button",name="Economic Twin").click()
            page.get_by_role("button",name="Reset 24h TOU tariff").click()
            expect(page.get_by_text("Kernel · offline TypeScript",exact=True)).to_be_visible()
            page.get_by_role("navigation").get_by_role("button",name="Loop Doctor").click()
            page.get_by_label("Upload follow-up CSV").set_input_files(dict(name="shifted-current.csv",mimeType="text/csv",buffer=current_case.encode()))
            page.get_by_role("button",name="Evaluate outcome").click()
            expect(page.get_by_role("heading",name="Outcome · Inconclusive")).to_be_visible()
            expect(page.get_by_text("Non-comparable; outcome gated to Inconclusive",exact=False)).to_be_visible()
            expect(page.get_by_role("region",name="Linked workspace audit")).to_contain_text("drift · inconclusive")
            with page.expect_download() as linked_bundle_download:
                page.get_by_role("button",name="Download Plant Case Bundle (JSON)").click()
            linked_bundle=json.loads(Path(linked_bundle_download.value.path()).read_text())
            unit_multi_loop=(base/"unit-multi-loop.csv").read_bytes().decode("utf-8")
            all_workspaces=["crossLoop","drift","safety","economic"]
            assert all(linked_bundle["workspaces"][name]["status"] in ("completed","inconclusive")
                       for name in all_workspaces)
            assert all(linked_bundle["workspaces"][name]["result"]["history"] for name in all_workspaces)
            expected_revision=os.environ.get("CONTROL_OS_BUILD_REVISION","unreleased")
            linked_events=[event for name in all_workspaces
                           for event in linked_bundle["workspaces"][name]["result"]["history"]]
            assert all(event["execution"]=="offline-kernel" and event["engineRevision"]==expected_revision
                       for event in linked_events)
            assert len(linked_bundle["workspaceEventOrder"])==len(linked_events)
            assert set(linked_bundle["workspaceEventOrder"])=={event["id"] for event in linked_events}
            assert linked_bundle["workspaces"]["drift"]["status"]=="inconclusive"
            assert len(linked_bundle["workspaces"]["drift"]["sourceSha256"])==2
            assert linked_bundle["record"]["review"]["checks"][-1]["outcome"]["status"]=="Inconclusive"
            review_events=[event["kind"] for event in linked_bundle["record"]["review"]["events"]]
            assert "observation_recorded" in review_events and "action_recorded" in review_events
            assert review_events[-1]=="followup_recorded"
            assert linked_bundle["record"]["review"]["action"]["taken"]=="Reviewed the setpoint and operating regime."
            assert linked_bundle["record"]["review"]["findings"][0]["observation"]=="feedback-disagreed"
            linked_bundle_audit=run_bundle_audit(Path(linked_bundle_download.value.path()),linked_bundle,
                                                 [baseline_case,current_case,unit_multi_loop])
            assert linked_bundle_audit["status"]=="verified"
            assert all(check["status"]=="verified" for check in linked_bundle_audit["windowReconstruction"]["checks"])
            expect(page.get_by_role("region",name="Case decision timeline")).to_contain_text("action_recorded")
            def accept_revision_prompts(dialog):
                dialog.accept("controls engineer" if "review role" in dialog.message else
                              "Captured drift follow-up and non-comparable disposition.")
            page.on("dialog",accept_revision_prompts)
            with page.expect_download() as corrected_revision_download:
                page.get_by_role("button",name="Record or download Plant Case revision history (JSON)").click()
            page.remove_listener("dialog",accept_revision_prompts)
            corrected_history_path=Path(corrected_revision_download.value.path())
            corrected_history=json.loads(corrected_history_path.read_text(encoding="utf-8"))
            assert len(corrected_history["revisions"])==2
            assert corrected_history["revisions"][0]["bundle"]["bundleSha256"]==initial_revision["revisions"][0]["bundle"]["bundleSha256"]
            assert corrected_history["revisions"][1]["supersedesBundleSha256"]==initial_revision["revisions"][0]["bundle"]["bundleSha256"]
            assert "/workspaces/drift" in " ".join(corrected_history["revisions"][1]["changedPaths"])
            assert "/record/review/checks" in " ".join(corrected_history["revisions"][1]["changedPaths"])
            history_audit=run_history_audit(corrected_history_path,corrected_history,[baseline_case,current_case,unit_multi_loop])
            assert history_audit["status"] in ("verified","incomplete")
            assert all(revision["audit"]["windowReconstruction"]["status"]=="verified"
                       for revision in history_audit["revisions"])
            page.get_by_label("Case",exact=True).select_option("")
            page.get_by_label("Upload baseline CSV").set_input_files(
                dict(name="third-case.csv",mimeType="text/csv",buffer=baseline_case.encode()))
            page.locator(".signal-map label").filter(has_text="Process value").locator("select").select_option("PT204.VALUE")
            page.locator(".signal-map label").filter(has_text="Setpoint *").locator("select").select_option("PC204.TARGET")
            page.get_by_label("Process value and setpoint unit").fill("kPa")
            page.get_by_role("button",name="Open case").click()
            expect(page.get_by_role("heading",name="Competing explanations")).to_be_visible()
            third_case_id=page.get_by_label("Case",exact=True).input_value()
            assert third_case_id and third_case_id not in {second_case_id,d["id"]}
            with page.expect_download() as casebook_download:
                page.get_by_role("button",name="Download full casebook handoff (JSON)").click()
            casebook_path=Path(casebook_download.value.path())
            casebook=json.loads(casebook_path.read_text(encoding="utf-8"))
            assert casebook["schema"]=="control-os.plant-casebook.v1"
            assert len(casebook["casebookSha256"])==64
            assert {entry["bundle"]["caseId"] for entry in casebook["cases"]}=={second_case_id,third_case_id}
            assert len(casebook["cases"][0]["history"]["revisions"])==2
            assert casebook["cases"][0]["history"]["revisions"][-1]["bundle"]["bundleSha256"]==casebook["cases"][0]["bundle"]["bundleSha256"]
            assert "Cases included: 2" in casebook["handoff"]
            assert baseline_case not in casebook_path.read_text(encoding="utf-8")
            page.get_by_label("Case",exact=True).select_option(second_case_id)
            page.once("dialog",lambda dialog:dialog.accept())
            page.get_by_role("button",name="Remove case from this browser").click()
            expect(page.get_by_label("Case",exact=True)).not_to_have_value(second_case_id)
            page.wait_for_function("caseId => localStorage.getItem('control-os.case-history.v1.' + caseId) === null && " +
                                   "localStorage.getItem('control-os.case-workspaces.v1.' + caseId) === null",arg=second_case_id)
            assert page.evaluate("""(caseId) => [
              localStorage.getItem("control-os.case-history.v1." + caseId),
              localStorage.getItem("control-os.case-workspaces.v1." + caseId),
            ]""",second_case_id)==[None,None]
            page.evaluate("""() => {
              const original = Storage.prototype.setItem;
              let caseListWrites = 0;
              let failed = false;
              Storage.prototype.setItem = function(key, value) {
                if (key === "loop-doctor.cases.v1" && !failed && ++caseListWrites === 2) {
                  failed = true;
                  throw new Error("Injected casebook storage failure");
                }
                return original.call(this, key, value);
              };
              window.restoreStorageForFaultTest = () => { Storage.prototype.setItem = original; };
            }""")
            page.get_by_label("Import verified casebook JSON").set_input_files(str(casebook_path))
            expect(page.locator('p[role="alert"]')).to_contain_text("full casebook transaction rolled back")
            page.evaluate("window.restoreStorageForFaultTest()")
            assert second_case_id not in page.evaluate(
                "JSON.parse(localStorage.getItem('loop-doctor.cases.v1') || '[]').map(item => item.id)")
            assert page.evaluate("localStorage.getItem('control-os.casebook-import-journal.v1')") is None
            assert page.evaluate("(caseId) => localStorage.getItem('control-os.case-workspaces.v1.' + caseId)", second_case_id) is None
            assert page.evaluate("(caseId) => localStorage.getItem('control-os.case-history.v1.' + caseId)", second_case_id) is None
            expect(page.get_by_label("Case",exact=True)).to_have_value(third_case_id)
            page.get_by_label("Import verified casebook JSON").set_input_files(str(casebook_path))
            expect(page.get_by_label("Case",exact=True)).to_have_value(third_case_id)
            expect(page.get_by_text("Imported 2 cases as one recoverable casebook transaction",exact=False)).to_be_visible()
            page.get_by_label("Case",exact=True).select_option(second_case_id)
            expect(page.get_by_role("region",name="Linked workspace audit")).to_contain_text("drift · inconclusive")
            with page.expect_download() as restored_history_download:
                page.get_by_role("button",name="Record or download Plant Case revision history (JSON)").click()
            restored_history=json.loads(Path(restored_history_download.value.path()).read_text(encoding="utf-8"))
            assert restored_history["historySha256"]==corrected_history["historySha256"]
            page.evaluate("""(caseId) => {
              const caseKey = "loop-doctor.cases.v1";
              const keys = [caseKey,
                "control-os.case-workspaces.v1." + caseId,
                "control-os.deleted-cases.v1." + caseId,
                "control-os.case-history.v1." + caseId,
              ].sort();
              const before = keys.map(key => ({key, before: localStorage.getItem(key)}));
              localStorage.setItem("control-os.casebook-import-journal.v1", JSON.stringify({
                version: 1, caseStorageKey: caseKey, caseIds: [caseId], state: "pending",
                activeBefore: sessionStorage.getItem("control-os.active-case.v1"), entries: before,
              }));
              localStorage.setItem(caseKey, JSON.stringify(JSON.parse(localStorage.getItem(caseKey) || "[]")
                .filter(item => item.id !== caseId)));
              localStorage.removeItem("control-os.case-workspaces.v1." + caseId);
              localStorage.removeItem("control-os.case-history.v1." + caseId);
              localStorage.setItem("control-os.deleted-cases.v1." + caseId, "deleted");
              sessionStorage.setItem("control-os.active-case.v1", "interrupted-active-change");
            }""", second_case_id)
            page.reload()
            page.get_by_role("button",name="Loop Doctor").click()
            expect(page.get_by_label("Case",exact=True)).to_have_value(third_case_id)
            assert page.evaluate("localStorage.getItem('control-os.casebook-import-journal.v1')") is None
            assert page.evaluate("(caseId) => localStorage.getItem('control-os.deleted-cases.v1.' + caseId)",second_case_id) is None
            expect(page.locator(f'option[value="{second_case_id}"]')).to_have_count(1)
            page.get_by_label("Case",exact=True).select_option(second_case_id)
            expect(page.get_by_role("region",name="Linked workspace audit")).to_contain_text("drift · inconclusive")
            recovered_history=json.loads(page.evaluate("(caseId) => localStorage.getItem('control-os.case-history.v1.' + caseId)",second_case_id))
            assert recovered_history["historySha256"]==corrected_history["historySha256"]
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
            expect(page.locator('option[value="travel"]')).to_have_attribute("disabled","")
            page.get_by_label("Trend channels").select_option("command")
            expect(page.locator("figcaption").filter(has_text="PV (teal)")).to_contain_text("range 50 to 53")
            expect(page.locator("figcaption").filter(has_text="OP (teal)")).to_contain_text("range 10 to 49")
        assert not any("PIC-204" in x or "PT204.VALUE" in x for x in external_posts)
        assert not errors,errors
        browser.close()
        print("PASS: real CSV upload, custom mapping, competing causes, action, reload, inconclusive and improved follow-ups, local download; no case data posted.")
finally: server.shutdown();server.server_close()
