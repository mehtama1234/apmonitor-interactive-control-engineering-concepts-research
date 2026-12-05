"""Exercise the paired reviewer route and local one-session exports in Chromium."""
from contextlib import ExitStack
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from functools import partial
import json
import csv
import re
import datetime as dt
import os
import shutil
import socket
import subprocess
import sys
import tempfile
from threading import Thread

from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
repo = root.parents[1]
sys.path.insert(0, str(root / "tests"))
from freeze_shadow_protocol import preflight
from score_shadow_reviews import ENROLLMENT_FIELDS, FIELDS
out = root / "out"
assert (out / "study.html").is_file()

def free_port():
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]

with tempfile.TemporaryDirectory(prefix="control-os-paired-browser-") as temporary:
    temp = Path(temporary)
    source = temp / "baseline.csv"
    source.write_text("timestamp,loop,pv,sp,op,mode\n2026-10-01T09:01:00Z,loop-1,10,10,20,AUTO\n2026-10-01T09:02:00Z,loop-1,11,10,21,AUTO\n", encoding="utf-8")
    wrong_source = temp / "wrong-baseline.csv"
    wrong_source.write_text(source.read_text(encoding="utf-8").replace(",11,10,21,", ",12,10,21,"), encoding="utf-8")
    bundle = temp / "outcome.json"
    generated = subprocess.run(["node", "--experimental-strip-types", str(root / "tests/fixtures/make-study-audit-case.mjs"), str(source), str(bundle)], cwd=repo, capture_output=True, text=True)
    assert generated.returncode == 0, generated.stderr
    outcome = json.loads(bundle.read_text(encoding="utf-8"))
    envelope = temp / "paired.json"
    empty = temp / "empty.json"
    assisted_empty = temp / "assisted-empty.json"
    made = subprocess.run(["node", "--experimental-strip-types", str(root / "tests/fixtures/make-paired-study-envelope.mjs"), str(bundle), str(envelope), str(empty), str(temp / "blinded-fixture.json"), str(assisted_empty)], cwd=repo, capture_output=True, text=True)
    assert made.returncode == 0, made.stderr
    blinded_path = temp / "blinded.json"
    created = subprocess.run(["node", "--experimental-strip-types", "--input-type=module", "-e",
        "import{readFile,writeFile}from'node:fs/promises';import{createBlindedShadowStudyBundle}from'./platform/frontend/src/lib/shadowStudyCase.ts';const b=JSON.parse(await readFile(process.argv[1],'utf8'));await writeFile(process.argv[2],JSON.stringify(await createBlindedShadowStudyBundle(b)));",
        str(bundle), str(blinded_path)], cwd=repo, capture_output=True, text=True)
    assert created.returncode == 0, created.stderr
    screened_at = dt.datetime.now(dt.timezone.utc) - dt.timedelta(minutes=2)
    enrolled_at = screened_at + dt.timedelta(minutes=1)

    port = free_port()
    server = ThreadingHTTPServer(("127.0.0.1", port), partial(SimpleHTTPRequestHandler, directory=str(out)))
    with ExitStack() as stack:
        thread = Thread(target=server.serve_forever, daemon=True); thread.start()
        stack.callback(server.shutdown)
        playwright = stack.enter_context(sync_playwright())
        browser = playwright.chromium.launch(headless=True, executable_path=os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE") or shutil.which("chromium"))
        stack.callback(browser.close)
        for assignment_ref, arm in [("assignment-u", "unaided"), ("assignment-a", "assisted")]:
            page = browser.new_page()
            errors = []
            uploads = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("request", lambda request: uploads.append(request.url) if request.method.upper() not in {"GET", "HEAD", "OPTIONS"} else None)
            page.goto(f"http://127.0.0.1:{port}/study.html", wait_until="domcontentloaded")
            page.get_by_label("Blinded Plant Case Bundle JSON").set_input_files(str(blinded_path))
            envelope_path = empty if arm == "unaided" else assisted_empty
            private_envelope = json.loads(envelope_path.read_text(encoding="utf-8"))
            assert len(private_envelope["assignmentCapsules"]) == 1
            assert len(private_envelope["assignmentCapsules"][0]) > 0
            private_text = json.dumps(private_envelope)
            hidden_reviewer, hidden_assignment = (("reviewer-a", "assignment-a") if arm == "unaided" else ("reviewer-u", "assignment-u"))
            assert hidden_reviewer not in private_text and hidden_assignment not in private_text
            page.get_by_label("Reviewer-specific empty envelope JSON").set_input_files(str(envelope_path))
            expect(page.get_by_text(f"Verified blinded case {outcome['caseId']}")).to_be_visible()
            page.get_by_label("Original baseline CSV").set_input_files(str(wrong_source))
            expect(page.locator(".study-review p[role='alert']")).to_contain_text("does not match the baseline SHA-256")
            page.get_by_label("Original baseline CSV").set_input_files(str(source))
            expect(page.get_by_text("Displaying original samples 1–2")).to_be_visible()
            expect(page.get_by_role("img", name="Process value and setpoint across the baseline window")).to_be_visible()
            page.get_by_text("Inspect mapped source rows").click()
            expect(page.get_by_role("table")).to_be_visible()
            expect(page.get_by_role("table")).to_contain_text("2026-10-01T09:01:00Z")
            expect(page.get_by_role("table")).to_contain_text("2026-10-01T09:02:00Z")
            page.get_by_role("button", name="Open assigned review").click()
            expect(page.get_by_text(f"Arm: {arm}")).to_be_visible()
            if arm == "unaided":
                expect(page.get_by_text("Unaided review: the recommendation is withheld. Record your independent first check before submitting.")).to_be_visible()
            else:
                expect(page.get_by_text("Assisted review: the recommendation is visible before the timer starts. Record your first check after reviewing it; this check is advice-exposed, not independent of the tool.")).to_be_visible()
            recommendation = page.get_by_text("Compare request with travel", exact=True)
            if arm == "assisted": expect(recommendation).to_be_visible()
            else: expect(recommendation).to_have_count(0)
            page.get_by_role("button", name="Begin timed review").click()
            page.get_by_label("Reviewer shift").fill("day")
            page.get_by_label("First check or explicit abstention").fill("Confirm transmitter range and response")
            page.wait_for_timeout(1100)
            page.get_by_role("button", name="Pause active timer").click()
            page.wait_for_timeout(1100)
            page.get_by_role("button", name="Resume active timer").click()
            page.wait_for_timeout(1100)
            page.get_by_role("button", name="Record review").click()
            expect(page.get_by_role("heading", name="Review recorded")).to_be_visible()
            with page.expect_download() as download_event:
                page.get_by_role("button", name="Download session envelope").click()
            download = download_event.value
            output = temp / f"{arm}-result.json"
            download.save_as(output)
            captured = json.loads(output.read_text(encoding="utf-8"))
            assert len(captured["sessions"]) == 1
            session = captured["sessions"][0]
            assert session["arm"] == arm and session["assignmentRef"] == assignment_ref
            assert session["adviceVisibleBeforeStart"] is (arm == "assisted")
            assert session["firstCheck"] == "Confirm transmitter range and response"
            assert session["activeSeconds"] > 0 and session["elapsedSeconds"] >= session["activeSeconds"]
            assert session["elapsedSeconds"] > session["activeSeconds"]
            assert "2026-10-01T09:01:00Z" not in json.dumps(captured)
            assert not any(key in captured for key in ("action", "findings", "outcome"))
            assert not uploads, f"Study review sent a non-read request: {uploads}"
            assert not errors, errors
            page.close()

    paired_path = temp / "paired-browser-exports.json"
    merged = subprocess.run(["node", "--experimental-strip-types", str(root / "tools/shadow-study-case.mjs"),
        "merge", str(temp / "unaided-result.json"), str(temp / "assisted-result.json")], cwd=repo, capture_output=True, text=True)
    assert merged.returncode == 0, merged.stderr
    paired_path.write_text(merged.stdout, encoding="utf-8")
    generated_rows = subprocess.run(["node", "--experimental-strip-types", str(root / "tools/shadow-study-case.mjs"),
        "exposures", str(paired_path), str(blinded_path)], cwd=repo, capture_output=True, text=True)
    assert generated_rows.returncode == 0, generated_rows.stderr
    rows = list(csv.DictReader(generated_rows.stdout.splitlines()))
    assert len(rows) == 2 and all("first check: " in row["evidence_ref"] for row in rows)
    for row in rows:
        row["judgment"] = "useful" if row["arm"] == "unaided" else "appropriate abstention"
        row["adjudicator"] = "synthetic browser integration fixture"
    exposure_path = temp / "exposures.csv"
    with exposure_path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=FIELDS); writer.writeheader(); writer.writerows(rows)

    template = root / "tests/benchmarks/shadow-review-preregistration-template.md"
    protocol = temp / "protocol.md"
    protocol_text = template.read_text(encoding="utf-8").replace("[ ]", "[x]")
    protocol_text = re.sub(r"\[(?![ xX]\])([^\]\n]+)\](?!\()", "reviewed synthetic browser-study value", protocol_text)
    protocol.write_text(protocol_text, encoding="utf-8")
    freeze = preflight(protocol, template, root / "tests/score_shadow_reviews.py")
    freeze["frozen_at_utc"] = "2026-10-01T09:00:00+00:00"
    freeze_path = temp / "protocol-freeze.json"
    freeze_path.write_text(json.dumps(freeze), encoding="utf-8")

    enrollment_row = {"case": outcome["caseId"], "unit": "synthetic-unit", "event_shift": "day",
        "screened_at": screened_at.isoformat(), "enrolled_at": enrolled_at.isoformat(), "eligibility": "eligible",
        "enrollment_status": "enrolled", "withdrawal_reason": "", "withdrawn_at": "",
        "withdrawal_data_use": "not_applicable", "dispute_status": "none", "dispute_ref": "",
        "followup_status": "pending", "adverse_event_status": "none", "adverse_review_status": "no_issue"}
    enrollment_path = temp / "enrollment.csv"
    with enrollment_path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=ENROLLMENT_FIELDS); writer.writeheader(); writer.writerow(enrollment_row)
    case_dir, blinded_dir, session_dir = temp / "cases", temp / "blinded-cases", temp / "study-sessions"
    case_dir.mkdir(); blinded_dir.mkdir(); session_dir.mkdir()
    shutil.copyfile(bundle, case_dir / "outcome.json")
    shutil.copyfile(blinded_path, blinded_dir / "blinded.json")
    shutil.copyfile(paired_path, session_dir / "paired.json")
    source_map = temp / "source-map.csv"
    with source_map.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.writer(stream); writer.writerow(["case", "source_id", "path"])
        writer.writerow([outcome["caseId"], "baseline", source.name])
    package = temp / "paired-study-audit.zip"
    packed = subprocess.run([sys.executable, str(root / "tools/study-audit-package.py"), "pack", str(exposure_path),
        "--enrollment", str(enrollment_path), "--case-bundles", str(case_dir), "--blinded-cases", str(blinded_dir),
        "--study-cases", str(session_dir), "--protocol", str(protocol), "--protocol-freeze", str(freeze_path),
        "--source-map", str(source_map), "--output", str(package)], cwd=repo, capture_output=True, text=True)
    assert packed.returncode in (0, 2), packed.stderr or packed.stdout
    verified = subprocess.run([sys.executable, str(root / "tools/study-audit-package.py"), "verify", str(package)],
        cwd=repo, capture_output=True, text=True)
    assert verified.returncode in (0, 2), verified.stderr or verified.stdout
    report = json.loads(verified.stdout)
    assert report["paired_session_audit"]["session_count"] == 2
    assert report["paired_session_audit"]["exposure_rows_bound"] == 2
    assert report["scoring"]["paired"] == 1
    assert report["plant_case_audit"]["all_registered_source_bytes_verified"] is True
    assert report["approval_authenticated"] is False
    print("Paired browser-to-audit journey verified isolated assignments, both reviewer exports, exposure rows, source bytes, and the portable study package; no partner approval or field result claimed.")
