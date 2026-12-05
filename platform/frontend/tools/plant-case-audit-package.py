#!/usr/bin/env python3
"""Build and verify an explicit, offline Plant Case evidence handoff archive."""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path, PurePosixPath
from audit_engine_identity import identify_audit_engine, require_matching_audit_engine

PACKAGE_SCHEMA = "control-os.plant-case-audit-package.v2"
MAX_CASE_BYTES = 32 * 1024 * 1024
MAX_SOURCE_BYTES = 32 * 1024 * 1024
MAX_PACKAGE_BYTES = 256 * 1024 * 1024
MAX_ENTRIES = 260
CHUNK_BYTES = 1024 * 1024
ROOT = Path(__file__).resolve().parents[3]
VERIFY_BUNDLE = ROOT / "platform/frontend/tools/verify-plant-case.mjs"
VERIFY_HISTORY = ROOT / "platform/frontend/tools/verify-plant-case-history.mjs"
ENGINE_FILES = (
    "platform/frontend/tools/plant-case-audit-package.py",
    "platform/frontend/tools/audit_engine_identity.py",
    "platform/frontend/tools/verify-plant-case.mjs",
    "platform/frontend/tools/verify-plant-case-history.mjs",
    "platform/frontend/src/lib/plantCase.ts",
    "platform/frontend/src/lib/historian.ts",
    "platform/frontend/src/lib/sourceScope.js",
    "platform/frontend/src/lib/importLimits.js",
    "platform/frontend/src/lib/analysisLimits.ts",
)


def audit_engine() -> dict:
    return identify_audit_engine(ROOT, ENGINE_FILES)


def sha256_file(path: Path) -> tuple[str, int]:
    digest = hashlib.sha256()
    size = 0
    with path.open("rb") as stream:
        while chunk := stream.read(CHUNK_BYTES):
            size += len(chunk)
            digest.update(chunk)
    return digest.hexdigest(), size


def safe_package_path(value: object) -> str:
    if not isinstance(value, str) or not value or "\\" in value:
        raise ValueError("Manifest contains an invalid package path.")
    path = PurePosixPath(value)
    if path.is_absolute() or any(part in {"", ".", ".."} for part in path.parts):
        raise ValueError("Manifest contains an unsafe package path.")
    return value


def parse_source_mapping(value: str, kind: str) -> tuple[int | None, str, Path]:
    if "=" not in value:
        raise ValueError("--source expects SOURCE_ID=PATH, or REVISION:SOURCE_ID=PATH for history.")
    selector, path = value.split("=", 1)
    if not selector or not path:
        raise ValueError("--source expects a non-empty source ID and file path.")
    revision = None
    source_id = selector
    if kind == "history":
        if ":" not in selector:
            raise ValueError("History source mappings must use REVISION:SOURCE_ID=PATH.")
        revision_text, source_id = selector.split(":", 1)
        if not revision_text.isdigit() or int(revision_text) < 1 or not source_id:
            raise ValueError("History source revision must be a positive integer.")
        revision = int(revision_text)
    elif ":" in selector:
        raise ValueError("Bundle source mappings use SOURCE_ID=PATH.")
    return revision, source_id, Path(path)


def artifact_kind(path: Path) -> str:
    try:
        record = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError) as error:
        raise ValueError(f"Cannot read Plant Case JSON: {error}") from error
    schema = record.get("schema") if isinstance(record, dict) else None
    if schema == "control-os.plant-case.v1":
        return "bundle"
    if schema == "control-os.plant-case-history.v1":
        return "history"
    raise ValueError("Input must be a control-os.plant-case.v1 bundle or control-os.plant-case-history.v1 history.")


def validate_source_selector(artifact: Path, kind: str, revision: int | None, source_id: str) -> str:
    record = json.loads(artifact.read_text(encoding="utf-8"))
    if kind == "bundle":
        if revision is not None:
            raise ValueError("Bundle source mapping cannot include a revision.")
        bundles = [(1, record)]
    else:
        bundles = [(item.get("sequence"), item.get("bundle", {}))
                   for item in record.get("revisions", []) if isinstance(item, dict)]
    candidates = [(seq, source) for seq, bundle in bundles
                  if revision is None or seq == revision
                  for source in bundle.get("sources", []) if isinstance(source, dict)
                  and source.get("id") == source_id]
    if len(candidates) != 1:
        raise ValueError(f"Source ID must identify exactly one registered source: {source_id}")
    digest = candidates[0][1].get("sha256")
    if not isinstance(digest, str) or not re.fullmatch(r"[a-fA-F0-9]{64}", digest):
        raise ValueError(f"Registered source has no valid SHA-256: {source_id}")
    return digest.lower()


def verifier_command(kind: str, artifact: Path, sources: list[dict]) -> list[str]:
    command = ["node", "--experimental-strip-types", str(VERIFY_HISTORY if kind == "history" else VERIFY_BUNDLE), str(artifact)]
    for source in sources:
        selector = f"{source['revision']}:" if kind == "history" else ""
        command.extend(["--source", f"{selector}{source['id']}={source['file']}"])
    return command


def run_verifier(kind: str, artifact: Path, sources: list[dict]) -> dict:
    result = subprocess.run(verifier_command(kind, artifact, sources), capture_output=True, text=True, check=False)
    try:
        report = json.loads(result.stdout)
    except json.JSONDecodeError as error:
        raise ValueError(f"Plant Case verifier did not return JSON: {result.stderr.strip()}") from error
    if result.returncode == 1 or report.get("status") == "invalid":
        raise ValueError("Plant Case verification failed: " + str(report.get("error", json.dumps(report, ensure_ascii=False))))
    if result.returncode not in {0, 2}:
        raise ValueError(f"Plant Case verifier exited unexpectedly ({result.returncode}): {result.stderr.strip()}")
    return report


def overall_status(report: dict) -> str:
    if report.get("status") == "invalid" or report.get("processAudit", {}).get("status") == "inconsistent":
        return "invalid"
    if report.get("status") == "incomplete" or report.get("processAudit", {}).get("status") == "incomplete":
        return "incomplete"
    return report.get("status", "unknown")


def stage_artifact(artifact: Path, kind: str, destination: Path) -> Path:
    limit = MAX_CASE_BYTES
    if artifact.stat().st_size > limit:
        raise ValueError(f"Plant Case input exceeds the {limit // (1024 * 1024)} MiB package limit.")
    name = "history.json" if kind == "history" else "case.json"
    target = destination / name
    shutil.copyfile(artifact, target)
    return target


def add_file_record(path: Path, relative_path: str) -> dict:
    digest, size = sha256_file(path)
    return {"path": relative_path, "sha256": digest, "bytes": size}


def cmd_pack(args: argparse.Namespace) -> int:
    artifact = args.artifact.resolve()
    if not artifact.is_file():
        raise ValueError("Plant Case artifact does not exist or is not a file.")
    kind = artifact_kind(artifact)
    raw_mappings = [parse_source_mapping(value, kind) for value in args.source]
    selectors: set[tuple[int | None, str]] = set()
    sources: list[dict] = []
    for revision, source_id, path in raw_mappings:
        selector = (revision, source_id)
        if selector in selectors:
            raise ValueError(f"Source mapping repeated: {selector}")
        selectors.add(selector)
        path = path.resolve()
        if not path.is_file():
            raise ValueError(f"Source file does not exist or is not a file: {path}")
        registered_hash = validate_source_selector(artifact, kind, revision, source_id)
        digest, size = sha256_file(path)
        if size > MAX_SOURCE_BYTES:
            raise ValueError(f"Source {source_id} exceeds the 32 MiB source-file limit.")
        if digest != registered_hash:
            raise ValueError(f"Source bytes do not match registered SHA-256 for {source_id}.")
        sources.append({"revision": revision, "id": source_id, "originalSha256": digest, "originalBytes": size, "input": path})

    output = args.output.resolve()
    if output == artifact or any(source["input"] == output for source in sources):
        raise ValueError("Output archive must not replace an input artifact or evidence file.")
    output.parent.mkdir(parents=True, exist_ok=True)
    engine = audit_engine()
    with tempfile.TemporaryDirectory(prefix="plant-case-audit-") as temp_name:
        stage = Path(temp_name)
        staged_artifact = stage_artifact(artifact, kind, stage)
        staged_sources = []
        for index, source in enumerate(sources, 1):
            rel = f"sources/evidence-{index:04d}.csv"
            destination = stage / rel
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source["input"], destination)
            staged_sources.append({**source, "file": destination, "packagePath": rel})
        report = run_verifier(kind, staged_artifact, staged_sources)
        (stage / "audit-report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

        artifact_rel = "history.json" if kind == "history" else "case.json"
        packaged_sources = [{key: value for key, value in source.items() if key in {"revision", "id", "originalSha256", "originalBytes", "packagePath"}}
                            for source in staged_sources]
        entries = [add_file_record(staged_artifact, artifact_rel), add_file_record(stage / "audit-report.json", "audit-report.json")]
        entries.extend(add_file_record(source["file"], source["packagePath"]) for source in staged_sources)
        manifest = {
            "schema": PACKAGE_SCHEMA,
            "artifactKind": kind,
            "createdAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "auditEngine": engine,
            "artifactPath": artifact_rel,
            "artifactSha256": sha256_file(staged_artifact)[0],
            "sources": packaged_sources,
            "files": entries,
            "auditStatusAtCreation": overall_status(report),
            "limits": {"caseBytes": MAX_CASE_BYTES, "sourceBytes": MAX_SOURCE_BYTES, "packageBytes": MAX_PACKAGE_BYTES},
        }
        (stage / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        fd, temp_output_name = tempfile.mkstemp(prefix=f".{output.name}.", suffix=".tmp", dir=output.parent)
        os.close(fd)
        try:
            with zipfile.ZipFile(temp_output_name, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
                for file in [stage / artifact_rel, stage / "audit-report.json", *(source["file"] for source in staged_sources), stage / "manifest.json"]:
                    archive.write(file, file.relative_to(stage).as_posix())
            if Path(temp_output_name).stat().st_size > MAX_PACKAGE_BYTES:
                raise ValueError("Created archive exceeds the 256 MiB package limit.")
            os.replace(temp_output_name, output)
        finally:
            Path(temp_output_name).unlink(missing_ok=True)
    print(json.dumps({"package": str(output), "artifactKind": kind, "sourceCount": len(sources), "auditStatus": overall_status(report)}, indent=2))
    return 0


def read_archive_member(archive: zipfile.ZipFile, info: zipfile.ZipInfo, destination: Path, max_bytes: int) -> dict:
    relative = safe_package_path(info.filename)
    if info.is_dir() or info.file_size > max_bytes:
        raise ValueError(f"Archive entry is not an allowed file or exceeds its size limit: {relative}")
    destination.parent.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256()
    size = 0
    with archive.open(info) as source, destination.open("wb") as target:
        while chunk := source.read(CHUNK_BYTES):
            size += len(chunk)
            if size > max_bytes:
                raise ValueError(f"Archive entry exceeds its size limit: {relative}")
            digest.update(chunk)
            target.write(chunk)
    if size != info.file_size:
        raise ValueError(f"Archive entry size is inconsistent: {relative}")
    return {"path": relative, "sha256": digest.hexdigest(), "bytes": size}


def cmd_verify(args: argparse.Namespace) -> int:
    package = args.package.resolve()
    if not package.is_file() or package.stat().st_size > MAX_PACKAGE_BYTES:
        raise ValueError("Audit package is missing or exceeds the 256 MiB package limit.")
    with zipfile.ZipFile(package) as archive, tempfile.TemporaryDirectory(prefix="plant-case-audit-verify-") as temp_name:
        infos = archive.infolist()
        if len(infos) > MAX_ENTRIES or len(infos) < 2:
            raise ValueError("Audit package has an invalid entry count.")
        if len({info.filename for info in infos}) != len(infos):
            raise ValueError("Audit package contains duplicate file paths.")
        info_by_name = {info.filename: info for info in infos}
        if "manifest.json" not in info_by_name:
            raise ValueError("Audit package has no manifest.json.")
        stage = Path(temp_name)
        manifest_path = stage / "manifest.json"
        read_archive_member(archive, info_by_name["manifest.json"], manifest_path, 1024 * 1024)
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if not isinstance(manifest, dict) or manifest.get("schema") != PACKAGE_SCHEMA:
            raise ValueError("Unsupported or invalid Plant Case audit package manifest.")
        require_matching_audit_engine(manifest.get("auditEngine"), audit_engine())
        kind = manifest.get("artifactKind")
        if kind not in {"bundle", "history"}:
            raise ValueError("Audit package artifact kind is invalid.")
        artifact_path = safe_package_path(manifest.get("artifactPath"))
        expected_artifact = "history.json" if kind == "history" else "case.json"
        if artifact_path != expected_artifact:
            raise ValueError("Manifest artifact path does not match the declared artifact kind.")
        records = manifest.get("files")
        if not isinstance(records, list) or len(records) + 1 != len(infos):
            raise ValueError("Manifest file list does not match archive contents.")
        record_by_path = {}
        for record in records:
            if not isinstance(record, dict):
                raise ValueError("Manifest file record is invalid.")
            path = safe_package_path(record.get("path"))
            if path in record_by_path or path == "manifest.json":
                raise ValueError("Manifest has duplicate or recursive file records.")
            record_by_path[path] = record
        if set(info_by_name) != set(record_by_path) | {"manifest.json"}:
            raise ValueError("Archive contains unlisted files or the manifest lists missing files.")
        declared_size = 0
        extracted: dict[str, Path] = {}
        for path, record in record_by_path.items():
            limit = MAX_SOURCE_BYTES if path.startswith("sources/") else MAX_CASE_BYTES
            dest = stage / path
            actual = read_archive_member(archive, info_by_name[path], dest, limit)
            declared_size += actual["bytes"]
            if declared_size > MAX_PACKAGE_BYTES:
                raise ValueError("Uncompressed audit package exceeds the 256 MiB limit.")
            if actual != {"path": path, "sha256": record.get("sha256"), "bytes": record.get("bytes")}:
                raise ValueError(f"Manifest hash or size mismatch for {path}.")
            extracted[path] = dest
        if manifest.get("artifactSha256") != record_by_path[artifact_path].get("sha256"):
            raise ValueError("Manifest artifact digest does not match its file record.")
        sources = manifest.get("sources")
        if not isinstance(sources, list):
            raise ValueError("Manifest sources must be a list.")
        used_paths = set()
        source_args = []
        for source in sources:
            if not isinstance(source, dict):
                raise ValueError("Manifest source mapping is invalid.")
            source_path = safe_package_path(source.get("packagePath"))
            if source_path not in extracted or source_path in used_paths:
                raise ValueError("Manifest source path is missing or repeated.")
            used_paths.add(source_path)
            if source.get("originalSha256") != record_by_path[source_path].get("sha256") or source.get("originalBytes") != record_by_path[source_path].get("bytes"):
                raise ValueError("Manifest source identity does not match packaged file bytes.")
            source_args.append({"revision": source.get("revision"), "id": source.get("id"), "file": extracted[source_path]})
        if set(record_by_path) != {artifact_path, "audit-report.json", *used_paths}:
            raise ValueError("Audit package contains an unexpected supporting file.")
        report = run_verifier(kind, extracted[artifact_path], source_args)
    print(json.dumps({"package": str(package), "artifactKind": kind, "sourceCount": len(sources), "status": overall_status(report), "verification": report}, indent=2, ensure_ascii=False))
    return 2 if overall_status(report) == "incomplete" else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)
    packer = subparsers.add_parser("pack", help="Create a portable audit ZIP; evidence is included only when explicitly mapped.")
    packer.add_argument("artifact", type=Path)
    packer.add_argument("--source", action="append", default=[], metavar="[REVISION:]SOURCE_ID=PATH")
    packer.add_argument("--output", "-o", required=True, type=Path)
    packer.set_defaults(handler=cmd_pack)
    verifier = subparsers.add_parser("verify", help="Verify package file hashes, source mappings, and Plant Case evidence offline.")
    verifier.add_argument("package", type=Path)
    verifier.set_defaults(handler=cmd_verify)
    args = parser.parse_args()
    try:
        return args.handler(args)
    except (OSError, ValueError, json.JSONDecodeError, zipfile.BadZipFile, subprocess.SubprocessError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
