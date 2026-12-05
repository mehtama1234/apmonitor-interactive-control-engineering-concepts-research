#!/usr/bin/env python3
"""Build and verify one multi-case offline audit package with explicitly mapped sources."""

from __future__ import annotations

import argparse
import csv
import hashlib
import importlib.util
import json
import os
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import sys
import tempfile
import zipfile
from audit_engine_identity import identify_audit_engine, require_matching_audit_engine
from reproducible_zip import package_created_at, write_deterministic_zip

ROOT = Path(__file__).resolve().parents[3]
CASEBOOK_TOOL = ROOT / "platform/frontend/tools/plant-casebook-package.py"
CASE_AUDIT_TOOL = ROOT / "platform/frontend/tools/plant-case-audit-package.py"
PACKAGE_SCHEMA = "control-os.plant-casebook-audit-package.v2"
MAX_MEMBER = 32 * 1024 * 1024
MAX_PACKAGE = 512 * 1024 * 1024
MAX_ENTRIES = 1040
MAX_SOURCE_MAPPINGS = 1024
CHUNK = 1024 * 1024
ENGINE_FILES = (
    "platform/frontend/tools/plant-casebook-audit-package.py",
    "platform/frontend/tools/audit_engine_identity.py",
    "platform/frontend/tools/reproducible_zip.py",
    "platform/frontend/tools/plant-casebook-package.py",
    "platform/frontend/tools/plant-case-audit-package.py",
    "platform/frontend/tools/verify-plant-case.mjs",
    "platform/frontend/tools/verify-plant-case-history.mjs",
    "platform/frontend/tools/verify-casebook-member.mjs",
    "platform/frontend/tools/render-casebook-handoff.mjs",
    "platform/frontend/src/lib/plantCase.ts",
    "platform/frontend/src/lib/historian.ts",
    "platform/frontend/src/lib/sourceScope.js",
    "platform/frontend/src/lib/importLimits.js",
    "platform/frontend/src/lib/analysisLimits.ts",
)


def load_helpers(path: Path, name: str):
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Cannot load verifier helpers from {path}.")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


case_audit = load_helpers(CASE_AUDIT_TOOL, "control_os_case_audit_package")


def audit_engine() -> dict:
    return identify_audit_engine(ROOT, ENGINE_FILES)


def sha256_file(path: Path) -> tuple[str, int]:
    digest = hashlib.sha256()
    size = 0
    with path.open("rb") as stream:
        while chunk := stream.read(CHUNK):
            size += len(chunk)
            digest.update(chunk)
    return digest.hexdigest(), size


def file_record(path: Path, archive_path: str) -> dict:
    digest, size = sha256_file(path)
    return {"path": archive_path, "sha256": digest, "bytes": size}


def run_casebook(command: str, archive: Path, directory: Path | None = None) -> None:
    args = [sys.executable, str(CASEBOOK_TOOL), command, str(archive)]
    if directory is not None:
        args.extend(["--output-dir", str(directory)])
    result = subprocess.run(args, capture_output=True, text=True, check=False)
    if result.returncode:
        raise ValueError("Casebook verification failed: " + (result.stderr.strip() or result.stdout.strip()))


def load_casebook(archive: Path, directory: Path) -> tuple[dict, dict[str, dict]]:
    if not archive.is_file() or archive.stat().st_size > MAX_PACKAGE:
        raise ValueError("Casebook is missing or exceeds the 512 MiB package limit.")
    run_casebook("verify", archive)
    run_casebook("extract", archive, directory)
    with zipfile.ZipFile(archive) as compressed:
        manifest = json.loads(compressed.read("casebook-manifest.json"))
    artifacts: dict[str, dict] = {}
    for entry in manifest["entries"]:
        if entry["kind"] == "case":
            target = artifacts.setdefault(entry["caseId"], {"case": None, "history": None})
            target["case"] = directory / entry["path"]
        else:
            target = artifacts.setdefault(entry["caseId"], {"case": None, "history": None})
            target["history"] = directory / entry["path"]
    if not artifacts or any(not entry["case"] for entry in artifacts.values()):
        raise ValueError("Verified casebook must contain at least one ordinary Plant Case.")
    return manifest, artifacts


def parse_source_mapping(value: str) -> tuple[str, int | None, str, Path]:
    if "=" not in value:
        raise ValueError("--source expects CASE_ID:SOURCE_ID=PATH or CASE_ID:REVISION:SOURCE_ID=PATH.")
    selector, raw_path = value.split("=", 1)
    parts = selector.split(":")
    if len(parts) == 2 and all(parts):
        case_id, source_id = parts
        revision = None
    elif len(parts) == 3 and parts[0] and parts[1].isdigit() and int(parts[1]) > 0 and parts[2]:
        case_id, revision, source_id = parts[0], int(parts[1]), parts[2]
    else:
        raise ValueError("--source expects CASE_ID:SOURCE_ID=PATH or CASE_ID:REVISION:SOURCE_ID=PATH.")
    if not raw_path:
        raise ValueError("--source requires a source file path.")
    return case_id, revision, source_id, Path(raw_path).resolve()


def source_mappings_from_csv(map_path: Path) -> list[dict]:
    required = {"case_id", "revision", "source_id", "registered_sha256", "source_name", "path"}
    mappings = []
    with map_path.open("r", encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if not reader.fieldnames or set(reader.fieldnames) != required:
            raise ValueError("Source map must use the header generated by the template command.")
        for row_number, row in enumerate(reader, 2):
            case_id, source_id, raw_path = row["case_id"].strip(), row["source_id"].strip(), row["path"].strip()
            raw_revision = row["revision"].strip()
            revision = int(raw_revision) if raw_revision.isdigit() and int(raw_revision) > 0 else None
            if not case_id or not source_id or not raw_path or (raw_revision and revision is None):
                raise ValueError(f"Source map row {row_number} needs a case, valid revision, source ID, and file path.")
            source_path = Path(raw_path)
            if not source_path.is_absolute():
                source_path = map_path.resolve().parent / source_path
            registered_sha = row["registered_sha256"].strip().lower()
            if len(registered_sha) != 64 or any(character not in "0123456789abcdef" for character in registered_sha):
                raise ValueError(f"Source map row {row_number} has an invalid registered SHA-256.")
            mappings.append({"caseId": case_id, "revision": revision, "id": source_id,
                             "input": source_path.resolve(), "file": source_path.resolve(),
                             "registeredSha256": registered_sha})
    if not mappings:
        raise ValueError("Source map has no rows.")
    return mappings


def report_verifier(kind: str, artifact: Path, sources: list[dict]) -> dict:
    command = ["node", "--experimental-strip-types",
               str(case_audit.VERIFY_HISTORY if kind == "history" else case_audit.VERIFY_BUNDLE), str(artifact)]
    for source in sources:
        selector = f"{source['revision']}:" if kind == "history" else ""
        command.extend(["--source", f"{selector}{source['id']}={source['file']}"])
    result = subprocess.run(command, capture_output=True, text=True, check=False)
    try:
        report = json.loads(result.stdout)
    except json.JSONDecodeError as error:
        raise ValueError(f"Plant Case verifier did not return JSON: {result.stderr.strip()}") from error
    if result.returncode == 1 or report.get("status") == "invalid":
        raise ValueError("Plant Case source audit failed: " + str(report.get("error", json.dumps(report))))
    if result.returncode not in {0, 2}:
        raise ValueError(f"Plant Case verifier exited unexpectedly ({result.returncode}): {result.stderr.strip()}")
    return report


def case_status(item: dict) -> str:
    statuses = [report["status"] for report in item["verification"].values()]
    return "incomplete" if "incomplete" in statuses else "verified"


def audit_casebook(casebook_path: Path, sources: list[dict], stage: Path) -> tuple[dict, dict, list[dict]]:
    stage.mkdir(parents=True, exist_ok=True)
    extracted = stage / "casebook-extracted"
    extracted.mkdir()
    _, artifacts = load_casebook(casebook_path, extracted)
    by_case: dict[str, list[dict]] = {case_id: [] for case_id in artifacts}
    selectors = [(source.get("caseId"), source.get("revision"), source.get("id")) for source in sources]
    if len(set(selectors)) != len(selectors):
        raise ValueError("A case/source/revision mapping was supplied more than once.")
    for source in sources:
        case_id = source["caseId"]
        if case_id not in artifacts:
            raise ValueError(f"Source mapping names a case outside this casebook: {case_id}")
        artifact = artifacts[case_id]["history"] or artifacts[case_id]["case"]
        kind = "history" if artifacts[case_id]["history"] else "bundle"
        if (kind == "history") != (source["revision"] is not None):
            raise ValueError(f"Source mapping for {case_id} must " +
                             ("include a revision for its history." if kind == "history" else "not include a revision."))
        expected = case_audit.validate_source_selector(artifact, kind, source["revision"], source["id"])
        if source.get("registeredSha256") and source["registeredSha256"] != expected:
            raise ValueError(f"Source map is stale for {case_id}:{source['id']}; regenerate it from this casebook.")
        digest, size = sha256_file(source["input"])
        if size > MAX_MEMBER:
            raise ValueError(f"Source file exceeds 32 MiB: {source['input'].name}")
        if digest != expected:
            raise ValueError(f"Source bytes do not match the registered SHA-256 for {case_id}:{source['id']}.")
        source["originalSha256"], source["originalBytes"] = digest, size
        by_case[case_id].append(source)

    case_reports: list[dict] = []
    for index, (case_id, entry) in enumerate(sorted(artifacts.items()), 1):
        mappings = by_case[case_id]
        history_path = entry["history"]
        if history_path:
            history_data = json.loads(history_path.read_text(encoding="utf-8"))
            latest_revision = history_data["revisions"][-1]["sequence"]
            bundle_sources = [source for source in mappings if source["revision"] == latest_revision]
        else:
            bundle_sources = mappings
        history_sources = mappings
        bundle_report_path = f"reports/case-{index:04d}-bundle.json"
        history_report_path = f"reports/case-{index:04d}-history.json" if history_path else None
        bundle_report = report_verifier("bundle", entry["case"], bundle_sources)
        verification = {"bundle": bundle_report}
        if history_path:
            history_report = report_verifier("history", history_path, history_sources)
            verification["history"] = history_report
        else:
            history_report_path = None
        bundle = json.loads(entry["case"].read_text(encoding="utf-8"))
        record = {
            "caseId": case_id,
            "bundleSha256": bundle["bundleSha256"].lower(),
            "historySha256": (json.loads(history_path.read_text(encoding="utf-8"))["historySha256"].lower()
                              if history_path else None),
            "bundleReportPath": bundle_report_path,
            "historyReportPath": history_report_path,
            "verification": verification,
        }
        case_reports.append(record)
    return {"schema": PACKAGE_SCHEMA, "cases": case_reports}, artifacts, sources


def stage_source_files(sources: list[dict], stage: Path) -> list[dict]:
    staged = []
    destinations: dict[str, tuple[str, Path]] = {}
    for source in sources:
        digest, size = sha256_file(source["input"])
        if size > MAX_MEMBER:
            raise ValueError(f"Source file exceeds 32 MiB: {source['input'].name}")
        if digest in destinations:
            path, destination = destinations[digest]
            if size != destination.stat().st_size:
                raise ValueError("Source digest collision with inconsistent byte count.")
        else:
            path = f"sources/source-{len(destinations) + 1:04d}.csv"
            destination = stage / path
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source["input"], destination)
            copied_digest, copied_size = sha256_file(destination)
            if copied_digest != digest or copied_size != size:
                raise ValueError(f"Source file changed while packaging: {source['input'].name}")
            destinations[digest] = (path, destination)
        staged.append({key: source[key] for key in ("caseId", "revision", "id")} |
                      ({"registeredSha256": source["registeredSha256"]} if source.get("registeredSha256") else {}) |
                      {"originalSha256": digest, "originalBytes": size,
                       "packagePath": path, "file": destination, "input": destination})
    return staged


def cmd_pack(args: argparse.Namespace) -> int:
    casebook = args.casebook.resolve()
    output = args.output.resolve()
    if output == casebook or output.exists():
        raise ValueError("Choose a new output path that does not replace an input file.")
    created_at = package_created_at(args.created_at)
    if args.source and args.source_map:
        raise ValueError("Use either --source or --source-map, not both.")
    if args.source_map:
        sources = source_mappings_from_csv(args.source_map.resolve())
    else:
        mappings = [parse_source_mapping(value) for value in args.source]
        sources = [{"caseId": case_id, "revision": revision, "id": source_id, "input": path, "file": path}
                   for case_id, revision, source_id, path in mappings]
    if len(sources) > MAX_SOURCE_MAPPINGS:
        raise ValueError("A casebook audit package can contain at most 1,024 source mappings.")
    output.parent.mkdir(parents=True, exist_ok=True)
    engine = audit_engine()
    with tempfile.TemporaryDirectory(prefix="plant-casebook-audit-") as temp_name:
        stage = Path(temp_name)
        shutil.copyfile(casebook, stage / "casebook.zip")
        staged_sources = stage_source_files(sources, stage)
        report, _, _ = audit_casebook(stage / "casebook.zip", staged_sources, stage)
        for index, case in enumerate(report["cases"], 1):
            (stage / case["bundleReportPath"]).parent.mkdir(parents=True, exist_ok=True)
            (stage / case["bundleReportPath"]).write_text(json.dumps(case["verification"]["bundle"], indent=2) + "\n", encoding="utf-8")
            if case["historyReportPath"]:
                (stage / case["historyReportPath"]).write_text(json.dumps(case["verification"]["history"], indent=2) + "\n", encoding="utf-8")
        (stage / "audit-report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        files = [file_record(stage / "casebook.zip", "casebook.zip"),
                 file_record(stage / "audit-report.json", "audit-report.json")]
        for case in report["cases"]:
            files.append(file_record(stage / case["bundleReportPath"], case["bundleReportPath"]))
            if case["historyReportPath"]:
                files.append(file_record(stage / case["historyReportPath"], case["historyReportPath"]))
        unique_files = {source["packagePath"]: source["file"] for source in staged_sources}
        files.extend(file_record(path, archive_path) for archive_path, path in unique_files.items())
        if len(files) + 1 > MAX_ENTRIES:
            raise ValueError("Casebook audit package exceeds its bounded entry count.")
        if any(record["bytes"] > MAX_PACKAGE if record["path"] == "casebook.zip" else record["bytes"] > MAX_MEMBER
               for record in files):
            raise ValueError("A casebook audit package member exceeds its size limit.")
        manifest = {
            "schema": PACKAGE_SCHEMA,
            "createdAt": created_at.isoformat().replace("+00:00", "Z"),
            "auditEngine": engine,
            "casebookPath": "casebook.zip",
            "casebookSha256": sha256_file(stage / "casebook.zip")[0],
            "cases": [{key: case[key] for key in ("caseId", "bundleSha256", "historySha256", "bundleReportPath", "historyReportPath")}
                      for case in report["cases"]],
            "sources": [{key: source[key] for key in ("caseId", "revision", "id", "originalSha256", "originalBytes", "packagePath")}
                        for source in staged_sources],
            "auditStatusAtCreation": "incomplete" if any(case_status(case) == "incomplete" for case in report["cases"]) else "verified",
            "files": files,
            "limits": {"memberBytes": MAX_MEMBER, "packageBytes": MAX_PACKAGE},
        }
        manifest_bytes = (json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
        if len(manifest_bytes) > 1024 * 1024:
            raise ValueError("Casebook audit manifest exceeds 1 MiB.")
        (stage / "manifest.json").write_bytes(manifest_bytes)
        fd, temporary_name = tempfile.mkstemp(prefix=f".{output.name}.", suffix=".tmp", dir=output.parent)
        os.close(fd)
        temporary = Path(temporary_name)
        try:
            with zipfile.ZipFile(temporary, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
                for record in files:
                    write_deterministic_zip(archive, record["path"], (stage / record["path"]).read_bytes(), created_at)
                write_deterministic_zip(archive, "manifest.json", (stage / "manifest.json").read_bytes(), created_at)
            if temporary.stat().st_size > MAX_PACKAGE:
                raise ValueError("Created casebook audit package exceeds 512 MiB.")
            os.replace(temporary, output)
        finally:
            temporary.unlink(missing_ok=True)
    print(json.dumps({"status": "created", "package": str(output), "caseCount": len(report["cases"]),
                      "sourceCount": len(staged_sources), "auditStatus": manifest["auditStatusAtCreation"]}, indent=2))
    return 0


def cmd_template(args: argparse.Namespace) -> int:
    casebook = args.casebook.resolve()
    output = args.output.resolve()
    if output.exists() or output == casebook:
        raise ValueError("Choose a new template path that does not replace an input file.")
    with tempfile.TemporaryDirectory(prefix="plant-casebook-source-map-") as temp_name:
        _, artifacts = load_casebook(casebook, Path(temp_name) / "extracted")
        rows = []
        for case_id, artifact in sorted(artifacts.items()):
            if artifact["history"]:
                history = json.loads(artifact["history"].read_text(encoding="utf-8"))
                revisions = [(revision["sequence"], revision["bundle"]) for revision in history["revisions"]]
            else:
                bundle = json.loads(artifact["case"].read_text(encoding="utf-8"))
                revisions = [(None, bundle)]
            for revision, bundle in revisions:
                for source in bundle.get("sources", []):
                    rows.append({"case_id": case_id, "revision": "" if revision is None else revision,
                                 "source_id": source["id"], "registered_sha256": source["sha256"].lower(),
                                 "source_name": source["name"], "path": ""})
    if not rows:
        raise ValueError("No registered sources exist in this casebook.")
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("x", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=["case_id", "revision", "source_id", "registered_sha256", "source_name", "path"])
        writer.writeheader()
        writer.writerows(rows)
    print(json.dumps({"status": "created", "output": str(output), "rows": len(rows),
                      "source_paths_selected": False}, indent=2))
    return 0


def safe_path(value: object) -> str:
    if not isinstance(value, str) or not value or "\\" in value or "\x00" in value:
        raise ValueError("Manifest contains an invalid package path.")
    path = PurePosixPath(value)
    if path.is_absolute() or any(part in {"", ".", ".."} for part in value.split("/")):
        raise ValueError("Manifest contains an unsafe package path.")
    return value


def extract_member(archive: zipfile.ZipFile, info: zipfile.ZipInfo, root: Path, max_bytes: int = MAX_MEMBER) -> dict:
    path = safe_path(info.filename)
    if info.is_dir() or info.file_size > max_bytes:
        raise ValueError(f"Archive member exceeds its size limit: {path}")
    destination = root / path
    destination.parent.mkdir(parents=True, exist_ok=True)
    digest, size = hashlib.sha256(), 0
    with archive.open(info) as source, destination.open("wb") as target:
        while chunk := source.read(CHUNK):
            size += len(chunk)
            if size > max_bytes:
                raise ValueError(f"Archive member exceeds its size limit: {path}")
            digest.update(chunk)
            target.write(chunk)
    if size != info.file_size:
        raise ValueError(f"Archive member size is inconsistent: {path}")
    return {"path": path, "sha256": digest.hexdigest(), "bytes": size}


def cmd_verify(args: argparse.Namespace) -> int:
    package = args.package.resolve()
    if not package.is_file() or package.stat().st_size > MAX_PACKAGE:
        raise ValueError("Package is missing or exceeds the 512 MiB limit.")
    with zipfile.ZipFile(package) as archive, tempfile.TemporaryDirectory(prefix="plant-casebook-audit-verify-") as temp:
        infos = archive.infolist()
        if len(infos) > MAX_ENTRIES or len({info.filename for info in infos}) != len(infos):
            raise ValueError("Package has too many entries or duplicate paths.")
        by_name = {info.filename: info for info in infos}
        if "manifest.json" not in by_name or len(infos) < 3:
            raise ValueError("Package is missing its manifest or required evidence.")
        root = Path(temp)
        manifest_file = extract_member(archive, by_name["manifest.json"], root)
        if manifest_file["bytes"] > 1024 * 1024:
            raise ValueError("Manifest exceeds 1 MiB.")
        manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
        if not isinstance(manifest, dict) or manifest.get("schema") != PACKAGE_SCHEMA:
            raise ValueError("Unsupported casebook audit package manifest.")
        require_matching_audit_engine(manifest.get("auditEngine"), audit_engine())
        records = manifest.get("files")
        if not isinstance(records, list) or len(records) + 1 != len(infos):
            raise ValueError("Manifest file list does not match package contents.")
        record_by_path = {}
        total = 0
        for record in records:
            if not isinstance(record, dict):
                raise ValueError("Manifest file record is malformed.")
            path = safe_path(record.get("path"))
            if path == "manifest.json" or path in record_by_path or path not in by_name:
                raise ValueError("Manifest has duplicate or missing files.")
            actual = extract_member(archive, by_name[path], root, MAX_PACKAGE if path == "casebook.zip" else MAX_MEMBER)
            if actual != {"path": path, "sha256": record.get("sha256"), "bytes": record.get("bytes")}:
                raise ValueError(f"Package file hash or size mismatch: {path}")
            total += actual["bytes"]
            if total > MAX_PACKAGE:
                raise ValueError("Uncompressed package exceeds 512 MiB.")
            record_by_path[path] = record
        if set(by_name) != set(record_by_path) | {"manifest.json"}:
            raise ValueError("Package contains unlisted or missing files.")
        casebook_path = safe_path(manifest.get("casebookPath"))
        if casebook_path != "casebook.zip" or casebook_path not in record_by_path or manifest.get("casebookSha256") != record_by_path[casebook_path]["sha256"]:
            raise ValueError("Casebook identity does not match its manifest entry.")
        sources = manifest.get("sources")
        if not isinstance(sources, list) or len(sources) > MAX_SOURCE_MAPPINGS:
            raise ValueError("Manifest source mappings are malformed.")
        extracted_sources = []
        used_paths: set[str] = set()
        for source in sources:
            if not isinstance(source, dict):
                raise ValueError("Manifest source mapping is malformed.")
            path = safe_path(source.get("packagePath"))
            if path not in record_by_path:
                raise ValueError("Source mapping points to a missing member.")
            used_paths.add(path)
            record = record_by_path[path]
            if source.get("originalSha256") != record["sha256"] or source.get("originalBytes") != record["bytes"]:
                raise ValueError("Mapped source identity does not match its archived bytes.")
            extracted_sources.append({"caseId": source.get("caseId"), "revision": source.get("revision"),
                                      "id": source.get("id"), "input": root / path, "file": root / path})
        manifest_cases = manifest.get("cases")
        if not isinstance(manifest_cases, list) or not manifest_cases:
            raise ValueError("Manifest must contain a non-empty case list.")
        expected_paths = {"casebook.zip", "audit-report.json", *used_paths}
        for case in manifest_cases:
            if not isinstance(case, dict):
                raise ValueError("Manifest case entry is malformed.")
            for key in ("bundleReportPath", "historyReportPath"):
                if case.get(key):
                    expected_paths.add(safe_path(case[key]))
        if set(record_by_path) != expected_paths:
            raise ValueError("Package contains unexpected or unlisted audit files.")
        checked_report, _, checked_sources = audit_casebook(root / casebook_path, extracted_sources, root / "reverified")
        recorded_report = json.loads((root / "audit-report.json").read_text(encoding="utf-8"))
        if checked_report != recorded_report:
            raise ValueError("Stored audit report differs from the independently recomputed case and source checks.")
        expected_cases = [{key: item[key] for key in ("caseId", "bundleSha256", "historySha256", "bundleReportPath", "historyReportPath")}
                          for item in checked_report["cases"]]
        if manifest_cases != expected_cases:
            raise ValueError("Case identities or audit report paths do not match the verified casebook.")
        for case in checked_report["cases"]:
            for artifact, report_key in (("bundle", "bundleReportPath"), ("history", "historyReportPath")):
                path = case.get(report_key)
                if path and json.loads((root / safe_path(path)).read_text(encoding="utf-8")) != case["verification"][artifact]:
                    raise ValueError(f"Individual audit report does not match recomputed result: {path}")
        status = "incomplete" if any(case_status(item) == "incomplete" for item in checked_report["cases"]) else "verified"
        if manifest.get("auditStatusAtCreation") != status:
            raise ValueError("Manifest audit status differs from the independently verified results.")
    print(json.dumps({"status": status, "package": str(package), "caseCount": len(checked_report["cases"]),
                      "sourceCount": len(checked_sources), "verification": checked_report}, indent=2, ensure_ascii=False))
    return 2 if status == "incomplete" else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    pack = sub.add_parser("pack", help="Create an offline multi-case audit package; sources are included only when explicitly mapped.")
    pack.add_argument("casebook", type=Path)
    pack.add_argument("--source", action="append", default=[], metavar="CASE_ID[:REVISION]:SOURCE_ID=PATH")
    pack.add_argument("--source-map", type=Path, help="Filled source map generated by the template command.")
    pack.add_argument("--created-at", help="Fix the UTC creation time for byte-reproducible packaging (ISO 8601, whole seconds).")
    pack.add_argument("--output", "-o", required=True, type=Path)
    pack.set_defaults(handler=cmd_pack)
    template = sub.add_parser("template", help="Create an empty, digest-pinned source map from a verified casebook.")
    template.add_argument("casebook", type=Path)
    template.add_argument("--output", "-o", required=True, type=Path)
    template.set_defaults(handler=cmd_template)
    verify = sub.add_parser("verify", help="Reverify casebook, histories, explicitly mapped original source bytes, and report integrity.")
    verify.add_argument("package", type=Path)
    verify.set_defaults(handler=cmd_verify)
    args = parser.parse_args()
    try:
        return args.handler(args)
    except (OSError, ValueError, KeyError, TypeError, AttributeError, IndexError,
            json.JSONDecodeError, zipfile.BadZipFile, subprocess.SubprocessError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
