#!/usr/bin/env python3
"""Package and re-run the full offline shadow-study ledger and case audit."""

from __future__ import annotations

import argparse
import csv
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from reproducible_zip import package_created_at, write_deterministic_zip

SCHEMA = "control-os.shadow-study-audit-package.v1"
ROOT = Path(__file__).resolve().parents[3]
SCORER = ROOT / "platform/frontend/tests/score_shadow_reviews.py"
MAX_LEDGER = 16 * 1024 * 1024
MAX_PROTOCOL = 2 * 1024 * 1024
MAX_CASE = 32 * 1024 * 1024
MAX_STUDY_CASE = 4 * 1024 * 1024
MAX_SOURCE = 32 * 1024 * 1024
MAX_UNCOMPRESSED = 512 * 1024 * 1024
MAX_ARCHIVE = 512 * 1024 * 1024
MAX_MEMBERS = 1100
CHUNK = 1024 * 1024
SOURCE_FIELDS = ["case", "source_id", "path"]


def digest(path: Path) -> tuple[str, int]:
    sha = hashlib.sha256()
    size = 0
    with path.open("rb") as stream:
        while block := stream.read(CHUNK):
            sha.update(block)
            size += len(block)
    return sha.hexdigest(), size


def safe_path(value: object) -> str:
    if not isinstance(value, str) or not value or "\\" in value:
        raise ValueError("Manifest contains an invalid path.")
    path = PurePosixPath(value)
    if path.is_absolute() or any(part in {"", ".", ".."} for part in path.parts):
        raise ValueError("Manifest contains an unsafe path.")
    return value


def copy_limited(source: Path, target: Path, limit: int) -> dict:
    if not source.is_file() or source.stat().st_size > limit:
        raise ValueError(f"Input is missing, not a regular file, or exceeds the {limit} byte limit: {source}")
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)
    sha, size = digest(target)
    return {"path": target.as_posix(), "sha256": sha, "bytes": size}


def read_source_map(path: Path | None) -> list[dict]:
    if path is None:
        return []
    mapped = []
    seen = set()
    with path.open(newline="", encoding="utf-8-sig") as stream:
        rows = csv.DictReader(stream)
        if rows.fieldnames != SOURCE_FIELDS:
            raise ValueError("Source map must have exactly these columns: case,source_id,path")
        for line, row in enumerate(rows, 2):
            case = (row.get("case") or "").strip()
            source_id = (row.get("source_id") or "").strip()
            source_path = (row.get("path") or "").strip()
            if not case or not source_id or "=" in source_id or not source_path:
                raise ValueError(f"Source-map line {line} requires case, source_id, and path")
            key = (case, source_id)
            if key in seen:
                raise ValueError(f"Source-map line {line} repeats {case}:{source_id}")
            seen.add(key)
            resolved = Path(source_path)
            if not resolved.is_absolute():
                resolved = path.resolve().parent / resolved
            if not resolved.is_file() or resolved.stat().st_size > MAX_SOURCE:
                raise ValueError(f"Mapped source is missing or exceeds 32 MiB: {resolved}")
            mapped.append({"case": case, "source_id": source_id, "input": resolved.resolve()})
    return mapped


def run_score(stage: Path, has_source_map: bool) -> dict:
    command = [sys.executable, str(SCORER), str(stage / "study/exposures.csv"),
               "--enrollment", str(stage / "study/enrollment.csv"),
               "--case-bundles", str(stage / "cases"),
               "--protocol-freeze", str(stage / "study/protocol-freeze.json"),
               "--protocol", str(stage / "study/protocol.md")]
    if has_source_map:
        command.extend(["--source-map", str(stage / "study/source-map.csv")])
    if any((stage / "study-cases").glob("*.json")):
        command.extend(["--study-cases", str(stage / "study-cases")])
    result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, check=False)
    try:
        report = json.loads(result.stdout)
    except json.JSONDecodeError as error:
        raise ValueError(f"Study scorer did not return a report: {result.stderr.strip()}") from error
    if result.returncode == 1:
        raise ValueError("Study audit is inconsistent: " + result.stderr.strip())
    if result.returncode not in {0, 2}:
        raise ValueError(f"Study scorer exited unexpectedly ({result.returncode}): {result.stderr.strip()}")
    return report


def records_for_stage(stage: Path, mapped: list[dict]) -> list[dict]:
    entries = []
    fixed = [
        ("study/exposures.csv", stage / "study/exposures.csv", MAX_LEDGER),
        ("study/enrollment.csv", stage / "study/enrollment.csv", MAX_LEDGER),
        ("study/protocol.md", stage / "study/protocol.md", MAX_PROTOCOL),
        ("study/protocol-freeze.json", stage / "study/protocol-freeze.json", MAX_LEDGER),
        ("study/source-map.csv", stage / "study/source-map.csv", MAX_LEDGER),
    ]
    for name, path, limit in fixed:
        if name == "study/source-map.csv" and not mapped:
            continue
        entries.append(file_record(name, path, limit))
    for path in sorted((stage / "cases").glob("*.json")):
        entries.append(file_record(path.relative_to(stage).as_posix(), path, MAX_CASE))
    for path in sorted((stage / "evidence").glob("*.csv")):
        entries.append(file_record(path.relative_to(stage).as_posix(), path, MAX_SOURCE))
    return entries


def file_record(name: str, path: Path, limit: int) -> dict:
    sha, size = digest(path)
    if size > limit:
        raise ValueError(f"Package input exceeds its per-file limit: {name}")
    return {"path": name, "sha256": sha, "bytes": size}


def canonical_json(value: object) -> bytes:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode("utf-8")


def verify_study_envelopes(stage: Path) -> dict:
    paths = sorted((stage / "study-cases").glob("*.json"))
    if not paths:
        return {"status": "not_supplied", "envelope_count": 0, "session_count": 0}
    with (stage / "study/exposures.csv").open(newline="", encoding="utf-8-sig") as stream:
        rows = list(csv.DictReader(stream))
    used_rows: set[int] = set(); case_ids: set[str] = set(); session_count = 0
    blinded_paths = sorted((stage / "blinded-cases").glob("*.json"))
    blinded_by_case = {}
    for blinded_path in blinded_paths:
        try:
            result = subprocess.run(["node", "--experimental-strip-types", str(ROOT / "platform/frontend/tools/verify-plant-case.mjs"), str(blinded_path)], cwd=ROOT, capture_output=True, text=True, check=False)
            blinded = json.loads(blinded_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error:
            raise ValueError(f"Could not verify blinded Plant Case: {blinded_path.name}") from error
        if result.returncode not in {0, 2} or not isinstance(blinded, dict):
            raise ValueError(f"Blinded Plant Case failed verification: {blinded_path.name}")
        if blinded.get("caseId") in blinded_by_case: raise ValueError("Blinded Plant Case directory repeats a case ID")
        blinded_by_case[blinded.get("caseId")] = blinded
    outcome_by_case = {}
    for outcome_path in sorted((stage / "cases").glob("*.json")):
        try: outcome = json.loads(outcome_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error: raise ValueError(f"Could not read outcome Plant Case: {outcome_path.name}") from error
        if isinstance(outcome, dict) and isinstance(outcome.get("caseId"), str):
            if outcome["caseId"] in outcome_by_case: raise ValueError("Outcome Plant Case directory repeats a case ID")
            outcome_by_case[outcome["caseId"]] = outcome
    for path in paths:
        envelope = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(envelope, dict) or envelope.get("schema") != "control-os.shadow-review-study-case.v2":
            raise ValueError(f"Unsupported paired study envelope: {path.name}")
        body = {key: value for key, value in envelope.items() if key != "envelopeSha256"}
        if hashlib.sha256(canonical_json(body)).hexdigest() != str(envelope.get("envelopeSha256", "")).lower():
            raise ValueError(f"Paired study envelope integrity check failed: {path.name}")
        case_id, capsules, sessions = envelope.get("caseId"), envelope.get("assignmentCapsules"), envelope.get("sessions")
        if not isinstance(case_id, str) or not case_id or case_id in case_ids or not isinstance(capsules, list) or not 1 <= len(capsules) <= 2 or not isinstance(sessions, list) or len(sessions) > 2:
            raise ValueError(f"Paired study envelope identity or sessions are invalid: {path.name}")
        case_ids.add(case_id)
        blinded = blinded_by_case.get(case_id)
        if not blinded or blinded.get("createdAt") != envelope.get("blindedBundleCreatedAt") or \
                str(blinded.get("bundleSha256", "")).lower() != str(envelope.get("blindedBundleSha256", "")).lower():
            raise ValueError(f"Paired study envelope is not bound to an included verified blinded Plant Case: {path.name}")
        outcome = outcome_by_case.get(case_id)
        blinded_review = blinded.get("record", {}).get("review", {})
        outcome_review = outcome.get("record", {}).get("review", {}) if outcome else {}
        if not outcome or blinded.get("record", {}).get("loop") != outcome.get("record", {}).get("loop") or \
                canonical_json(blinded_review.get("baseline")) != canonical_json(outcome_review.get("baseline")) or \
                canonical_json(blinded_review.get("advice")) != canonical_json(outcome_review.get("advice")):
            raise ValueError(f"Blinded and outcome Plant Cases do not share the same baseline and recommendation: {case_id}")
        assignments = []
        for capsule in capsules:
            if not isinstance(capsule, dict) or capsule.get("schema") != "control-os.shadow-review-assignment-capsule.v1" or \
                    capsule.get("caseId") != case_id or str(capsule.get("blindedBundleSha256", "")).lower() != str(envelope.get("blindedBundleSha256", "")).lower() or \
                    str(capsule.get("rosterSha256", "")).lower() != str(envelope.get("assignmentRosterSha256", "")).lower():
                raise ValueError(f"Paired assignment capsule identity is invalid: {path.name}")
            assignment, sibling = capsule.get("assignment"), capsule.get("siblingLeafSha256")
            if not isinstance(assignment, dict) or sorted(assignment) != ["arm", "assignmentRef", "commitmentNonce", "reviewerCode"] or \
                    not re.fullmatch(r"[a-f\d]{32}", str(assignment.get("commitmentNonce", "")), re.IGNORECASE) or \
                    not isinstance(sibling, str) or not re.fullmatch(r"[a-f\d]{64}", sibling, re.IGNORECASE):
                raise ValueError(f"Paired assignment capsule is incomplete: {path.name}")
            leaf = hashlib.sha256(canonical_json({"contract": "control-os.shadow-review-assignment-leaf.v1", "assignment": assignment})).hexdigest()
            root = hashlib.sha256(canonical_json({"contract": "control-os.shadow-review-assignment-roster-root.v1",
                "rosterId": capsule.get("rosterId"), "caseId": case_id,
                "blindedBundleSha256": str(envelope["blindedBundleSha256"]).lower(),
                "assignmentLeafSha256s": sorted([leaf, sibling.lower()])})).hexdigest()
            if root != str(envelope.get("assignmentRosterSha256", "")).lower():
                raise ValueError(f"Paired assignment capsule proof failed: {path.name}")
            assignments.append(assignment)
        if len({item.get("assignmentRef") for item in assignments}) != len(assignments) or \
                len({item.get("arm") for item in assignments}) != len(assignments) or \
                len({capsule.get("rosterId") for capsule in capsules}) != 1:
            raise ValueError(f"Paired envelope repeats an assignment or roster identity: {path.name}")
        session_ids: set[str] = set(); reviewers: set[str] = set(); arms: set[str] = set()
        for session in sessions:
            if not isinstance(session, dict): raise ValueError(f"Invalid paired session: {path.name}")
            sid, reviewer, arm = session.get("sessionId"), session.get("reviewerCode"), session.get("arm")
            assignment = next((item for item in assignments if isinstance(item, dict) and item.get("assignmentRef") == session.get("assignmentRef")), None)
            if not assignment or assignment.get("reviewerCode") != reviewer or assignment.get("arm") != arm or \
                    session.get("adviceVisibleBeforeStart") is not (arm == "assisted") or sid in session_ids or reviewer in reviewers or arm in arms:
                raise ValueError(f"Paired session does not match its unique assignment: {path.name}")
            basis = {key: value for key, value in session.items() if key != "basisSha256"}
            basis_body = {"contract": "control-os.shadow-review-session-basis.v2", "caseId": case_id,
                          "blindedBundleSha256": envelope["blindedBundleSha256"],
                          "assignmentRosterSha256": envelope["assignmentRosterSha256"], **basis}
            if hashlib.sha256(canonical_json(basis_body)).hexdigest() != str(session.get("basisSha256", "")).lower():
                raise ValueError(f"Paired session basis fingerprint failed: {path.name}")
            matches = [i for i, row in enumerate(rows) if row.get("case") == case_id and row.get("reviewer") == reviewer and row.get("arm") == arm and
                       row.get("reviewer_shift") == session.get("reviewerShift") and row.get("started_at") == session.get("startedAt") and
                       row.get("submitted_at") == session.get("submittedAt") and row.get("elapsed_seconds") == str(session.get("elapsedSeconds")) and
                       row.get("active_seconds") == str(session.get("activeSeconds")) and
                       f"first check: {session.get('firstCheck')};" in row.get("evidence_ref", "")]
            if len(matches) != 1 or matches[0] in used_rows: raise ValueError(f"Paired session must match one unused exposure row: {path.name}")
            used_rows.add(matches[0]); session_ids.add(sid); reviewers.add(reviewer); arms.add(arm); session_count += 1
        expected = "awaiting_review" if not sessions else "ready_for_adjudication" if len(sessions) == 2 and len(arms) == 2 else "incomplete"
        if envelope.get("status") != expected: raise ValueError(f"Paired study status differs from its sessions: {path.name}")
    if set(blinded_by_case) != case_ids: raise ValueError("Blinded Plant Case files and paired envelopes do not have the same case IDs")
    return {"status": "consistent", "envelope_count": len(paths), "blinded_bundle_count": len(blinded_by_case), "session_count": session_count,
            "exposure_rows_bound": len(used_rows), "cases": sorted(case_ids),
            "limits": ["Hashes do not authenticate reviewer identity, assignment concealment, consent, screen visibility, or approval."]}


def stage_inputs(args: argparse.Namespace, stage: Path) -> tuple[list[dict], bool]:
    exposures = args.exposures.resolve()
    enrollment = args.enrollment.resolve()
    protocol = args.protocol.resolve()
    freeze = args.protocol_freeze.resolve()
    case_dir = args.case_bundles.resolve()
    if not case_dir.is_dir():
        raise ValueError("--case-bundles must name a directory")
    case_files = sorted(case_dir.glob("*.json"))
    if len(case_files) > 256:
        raise ValueError("At most 256 Plant Case bundles can be included")
    mapped = read_source_map(args.source_map.resolve() if args.source_map else None)
    stage.joinpath("cases").mkdir(parents=True, exist_ok=True)
    if mapped:
        stage.joinpath("evidence").mkdir(parents=True, exist_ok=True)
    if args.study_cases:
        study_case_dir = args.study_cases.resolve()
        if not study_case_dir.is_dir(): raise ValueError("--study-cases must name a directory")
        study_case_files = sorted(study_case_dir.glob("*.json"))
        if len(study_case_files) > 256: raise ValueError("At most 256 paired study envelopes can be included")
        stage.joinpath("study-cases").mkdir(parents=True, exist_ok=True)
        for index, source in enumerate(study_case_files, 1):
            copy_limited(source, stage / f"study-cases/session-{index:04d}.json", MAX_STUDY_CASE)
        if not args.blinded_cases or not args.blinded_cases.resolve().is_dir():
            raise ValueError("--study-cases requires --blinded-cases with the exact reviewer-facing bundle files")
        blinded_files = sorted(args.blinded_cases.resolve().glob("*.json"))
        if len(blinded_files) > 256: raise ValueError("At most 256 blinded Plant Case bundles can be included")
        stage.joinpath("blinded-cases").mkdir(parents=True, exist_ok=True)
        for index, source in enumerate(blinded_files, 1):
            copy_limited(source, stage / f"blinded-cases/case-{index:04d}.json", MAX_CASE)
    elif args.blinded_cases:
        raise ValueError("--blinded-cases requires --study-cases")
    copy_limited(exposures, stage / "study/exposures.csv", MAX_LEDGER)
    copy_limited(enrollment, stage / "study/enrollment.csv", MAX_LEDGER)
    copy_limited(protocol, stage / "study/protocol.md", MAX_PROTOCOL)
    copy_limited(freeze, stage / "study/protocol-freeze.json", MAX_LEDGER)
    for index, source in enumerate(case_files, 1):
        copy_limited(source, stage / f"cases/case-{index:04d}.json", MAX_CASE)

    source_map_path = stage / "study/source-map.csv"
    if mapped:
        source_map_path.parent.mkdir(parents=True, exist_ok=True)
        with source_map_path.open("w", newline="", encoding="utf-8") as stream:
            writer = csv.DictWriter(stream, fieldnames=SOURCE_FIELDS)
            writer.writeheader()
            for index, source in enumerate(mapped, 1):
                archive_path = f"evidence/source-{index:04d}.csv"
                copy_limited(source["input"], stage / archive_path, MAX_SOURCE)
                writer.writerow({"case": source["case"], "source_id": source["source_id"], "path": f"../{archive_path}"})
    return mapped, bool(mapped)


def write_archive(stage: Path, output: Path, manifest: dict, members: list[str], created_at: datetime) -> None:
    manifest_path = stage / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    output.parent.mkdir(parents=True, exist_ok=True)
    fd, temp_name = tempfile.mkstemp(prefix=f".{output.name}.", suffix=".tmp", dir=output.parent)
    os.close(fd)
    try:
        with zipfile.ZipFile(temp_name, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
            for name in [*members, "manifest.json"]:
                write_deterministic_zip(archive, name, (stage / name).read_bytes(), created_at)
        if Path(temp_name).stat().st_size > MAX_ARCHIVE:
            raise ValueError("Compressed audit package exceeds 512 MiB")
        os.replace(temp_name, output)
    finally:
        Path(temp_name).unlink(missing_ok=True)


def pack(args: argparse.Namespace) -> int:
    output = args.output.resolve()
    created_at = package_created_at(args.created_at)
    inputs = [args.exposures.resolve(), args.enrollment.resolve(), args.protocol.resolve(), args.protocol_freeze.resolve()]
    if args.source_map:
        inputs.append(args.source_map.resolve())
    if args.study_cases:
        inputs.extend(path.resolve() for path in args.study_cases.resolve().glob("*.json"))
    if args.blinded_cases:
        inputs.extend(path.resolve() for path in args.blinded_cases.resolve().glob("*.json"))
    case_dir = args.case_bundles.resolve()
    inputs.extend(path.resolve() for path in case_dir.glob("*.json"))
    for mapping in read_source_map(args.source_map.resolve()) if args.source_map else []:
        inputs.append(mapping["input"])
    if output in inputs or output == case_dir:
        raise ValueError("Output archive cannot replace an input file")
    with tempfile.TemporaryDirectory(prefix="shadow-study-package-") as temp:
        stage = Path(temp)
        _, has_source_map = stage_inputs(args, stage)
        score_report = run_score(stage, has_source_map)
        paired_report = verify_study_envelopes(stage)
        (stage / "study-score.json").write_text(json.dumps(score_report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        records = records_for_stage(stage, read_source_map(args.source_map.resolve()) if args.source_map else [])
        records.append(file_record("study-score.json", stage / "study-score.json", MAX_LEDGER))
        records.extend(file_record(path.relative_to(stage).as_posix(), path, MAX_STUDY_CASE)
                       for path in sorted((stage / "study-cases").glob("*.json")))
        records.extend(file_record(path.relative_to(stage).as_posix(), path, MAX_CASE)
                       for path in sorted((stage / "blinded-cases").glob("*.json")))
        uncompressed = sum(item["bytes"] for item in records)
        if uncompressed > MAX_UNCOMPRESSED:
            raise ValueError("Uncompressed study package exceeds 512 MiB")
        manifest = {
            "schema": SCHEMA,
            "created_at_utc": created_at.isoformat(),
            "scorer_sha256": digest(SCORER)[0],
            "analysis_component_manifest_sha256": score_report["protocol_freeze"]["analysis_component_manifest_sha256"],
            "study_score_status_at_creation": score_report.get("plant_case_audit", {}).get("status", "not_scored"),
            "paired_session_audit": paired_report,
            "protocol_approval_authenticated": score_report.get("protocol_freeze", {}).get("approval_authenticated") is True,
            "files": records,
            "limits": {"ledger_bytes": MAX_LEDGER, "case_bytes": MAX_CASE, "source_bytes": MAX_SOURCE, "uncompressed_bytes": MAX_UNCOMPRESSED},
        }
        members = [item["path"] for item in records]
        write_archive(stage, output, manifest, members, created_at)
    print(json.dumps({"package": str(output), "status": score_report.get("plant_case_audit", {}).get("status", "not_scored"),
                      "screened": score_report.get("screened", 0), "enrolled": score_report.get("enrolled_eligible_denominator", 0),
                      "approval_authenticated": False}, indent=2))
    return 0


def extract_member(archive: zipfile.ZipFile, info: zipfile.ZipInfo, stage: Path, limit: int) -> dict:
    name = safe_path(info.filename)
    if info.is_dir() or info.file_size > limit:
        raise ValueError(f"Archive member exceeds its limit: {name}")
    target = stage / name
    target.parent.mkdir(parents=True, exist_ok=True)
    sha, size = hashlib.sha256(), 0
    with archive.open(info) as source, target.open("wb") as destination:
        while block := source.read(CHUNK):
            size += len(block)
            if size > limit:
                raise ValueError(f"Archive member exceeds its limit: {name}")
            sha.update(block)
            destination.write(block)
    if size != info.file_size:
        raise ValueError(f"Archive member size mismatch: {name}")
    return {"path": name, "sha256": sha.hexdigest(), "bytes": size}


def verify(args: argparse.Namespace) -> int:
    package = args.package.resolve()
    if not package.is_file() or package.stat().st_size > MAX_ARCHIVE:
        raise ValueError("Study package is missing or exceeds 512 MiB")
    with zipfile.ZipFile(package) as archive, tempfile.TemporaryDirectory(prefix="shadow-study-verify-") as temp:
        infos = archive.infolist()
        if len(infos) > MAX_MEMBERS or len(infos) < 2 or len({item.filename for item in infos}) != len(infos):
            raise ValueError("Study archive has invalid or duplicate members")
        info_by_name = {item.filename: item for item in infos}
        if "manifest.json" not in info_by_name:
            raise ValueError("Study archive has no manifest")
        stage = Path(temp)
        (stage / "cases").mkdir(parents=True, exist_ok=True)
        extract_member(archive, info_by_name["manifest.json"], stage, MAX_LEDGER)
        manifest = json.loads((stage / "manifest.json").read_text(encoding="utf-8"))
        if manifest.get("schema") != SCHEMA:
            raise ValueError("Unsupported study package schema")
        records = manifest.get("files")
        if not isinstance(records, list) or any(not isinstance(item, dict) for item in records):
            raise ValueError("Study manifest file records are invalid")
        record_names = [safe_path(item.get("path")) for item in records]
        if len(record_names) != len(set(record_names)) or set(record_names) != set(info_by_name) - {"manifest.json"}:
            raise ValueError("Manifest files do not match archive members")
        total = 0
        checked = []
        for record in records:
            name = safe_path(record.get("path"))
            limit = MAX_SOURCE if name.startswith("evidence/") else MAX_CASE if name.startswith(("cases/", "blinded-cases/")) else MAX_STUDY_CASE if name.startswith("study-cases/") else MAX_LEDGER if name.endswith(".csv") or name.endswith(".json") else MAX_PROTOCOL
            actual = extract_member(archive, info_by_name[name], stage, limit)
            total += actual["bytes"]
            if total > MAX_UNCOMPRESSED:
                raise ValueError("Uncompressed study package exceeds 512 MiB")
            if actual != {"path": name, "sha256": record.get("sha256"), "bytes": record.get("bytes")}:
                raise ValueError(f"Manifest hash or size mismatch: {name}")
            checked.append(name)
        if digest(SCORER)[0] != manifest.get("scorer_sha256"):
            raise ValueError("Current scorer bytes differ from the study package scorer fingerprint")
        required = {"study/exposures.csv", "study/enrollment.csv", "study/protocol.md", "study/protocol-freeze.json", "study-score.json"}
        if not required.issubset(checked) or any(name.startswith("cases/") and not name.endswith(".json") for name in checked):
            raise ValueError("Study package is missing required inputs or has an invalid case path")
        has_source_map = "study/source-map.csv" in checked
        score_report = run_score(stage, has_source_map)
        paired_report = verify_study_envelopes(stage)
        if manifest.get("paired_session_audit") != paired_report:
            raise ValueError("Paired study session audit differs from the packaged audit")
        if manifest.get("analysis_component_manifest_sha256") != score_report.get("protocol_freeze", {}).get("analysis_component_manifest_sha256"):
            raise ValueError("Package analysis-component manifest differs from the frozen protocol identity")
    audit = score_report.get("plant_case_audit", {})
    status = audit.get("status", "not_scored")
    output = {"package": str(package), "status": status, "screened": score_report.get("screened", 0),
              "enrolled": score_report.get("enrolled_eligible_denominator", 0),
              "protocol_freeze": score_report.get("protocol_freeze", {}), "plant_case_audit": audit,
              "scoring": score_report,
              "paired_session_audit": paired_report,
              "approval_authenticated": False,
              "limits": ["This package verifies ledger/case/source consistency only; it does not authenticate approvals, study conduct, usefulness, safety, or field efficacy."]}
    print(json.dumps(output, indent=2, ensure_ascii=False))
    return 2 if status == "incomplete" else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    packer = commands.add_parser("pack", help="Create a portable, explicitly mapped study audit ZIP")
    packer.add_argument("exposures", type=Path)
    packer.add_argument("--enrollment", required=True, type=Path)
    packer.add_argument("--case-bundles", required=True, type=Path)
    packer.add_argument("--protocol", required=True, type=Path)
    packer.add_argument("--protocol-freeze", required=True, type=Path)
    packer.add_argument("--source-map", type=Path)
    packer.add_argument("--study-cases", type=Path, help="Directory of paired session envelopes to bind to exposure rows")
    packer.add_argument("--blinded-cases", type=Path, help="Directory of the exact blinded Plant Case bundles used by those sessions")
    packer.add_argument("--output", "-o", required=True, type=Path)
    packer.add_argument("--created-at", help="Fix the UTC creation time for byte-reproducible packaging (ISO 8601, whole seconds).")
    packer.set_defaults(handler=pack)
    verifier = commands.add_parser("verify", help="Re-run protocol, chronology, scoring, case, and source checks offline")
    verifier.add_argument("package", type=Path)
    verifier.set_defaults(handler=verify)
    args = parser.parse_args()
    try:
        return args.handler(args)
    except (OSError, ValueError, json.JSONDecodeError, zipfile.BadZipFile, subprocess.SubprocessError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
