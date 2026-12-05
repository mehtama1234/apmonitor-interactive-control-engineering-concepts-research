#!/usr/bin/env python3
"""Pack, verify, and safely extract a multi-case Plant Case handoff."""

from __future__ import annotations

import argparse
from datetime import datetime
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile
from reproducible_zip import package_created_at, write_deterministic_zip

SCHEMA = "control-os.plant-casebook-archive.v1"
MAX_MEMBER = 32 * 1024 * 1024
MAX_TOTAL = 256 * 1024 * 1024
MAX_ENTRIES = 520
ROOT = Path(__file__).resolve().parents[3]
MEMBER_VERIFIER = ROOT / "platform/frontend/tools/verify-casebook-member.mjs"
HANDOFF_RENDERER = ROOT / "platform/frontend/tools/render-casebook-handoff.mjs"
HANDOFF_PATH = "SHIFT-HANDOFF.txt"


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def verify_member(kind: str, path: Path) -> dict:
    result = subprocess.run(
        ["node", "--experimental-strip-types", str(MEMBER_VERIFIER), kind, str(path)],
        capture_output=True, text=True, check=False,
    )
    if result.returncode:
        raise ValueError(f"Invalid {kind} file {path.name}: {result.stderr.strip() or result.stdout.strip()}")
    value = json.loads(result.stdout)
    if not isinstance(value, dict) or not isinstance(value.get("caseId"), str):
        raise ValueError(f"Verifier returned an invalid identity for {path.name}.")
    return value


def render_handoff(case_data: list[bytes]) -> bytes:
    with tempfile.TemporaryDirectory(prefix="control-os-casebook-") as directory:
        files = []
        for index, data in enumerate(case_data, start=1):
            path = Path(directory) / f"case-{index:04d}.json"
            path.write_bytes(data)
            files.append(str(path))
        result = subprocess.run(["node", "--experimental-strip-types", str(HANDOFF_RENDERER), *files],
                                capture_output=True, check=False)
        if result.returncode:
            message = result.stderr.decode("utf-8", errors="replace").strip()
            raise ValueError(f"Could not render the casebook shift handoff: {message}")
        return result.stdout


def safe_path(value: object) -> str:
    if not isinstance(value, str) or not value or "\\" in value:
        raise ValueError("Manifest contains an invalid path.")
    if value.startswith("/") or "\x00" in value or any(part in {"", ".", ".."} for part in value.split("/")):
        raise ValueError("Manifest contains an unsafe path.")
    return value


def build_package(case_paths: list[Path], history_paths: list[Path], created_at: datetime | None = None) -> tuple[bytes, dict]:
    created_at = created_at or package_created_at(None)
    if not case_paths:
        raise ValueError("Select at least one Plant Case bundle.")
    if len(case_paths) > 256 or len(history_paths) > 256:
        raise ValueError("A casebook can contain at most 256 bundles and histories.")
    records: list[tuple[str, str, str, bytes, str]] = []
    cases: dict[str, str] = {}
    for index, source in enumerate(case_paths, start=1):
        if source.stat().st_size > MAX_MEMBER:
            raise ValueError(f"Plant Case bundle exceeds 32 MiB: {source.name}")
        data = source.read_bytes()
        if len(data) > MAX_MEMBER:
            raise ValueError(f"Plant Case bundle exceeds 32 MiB: {source.name}")
        with tempfile.NamedTemporaryFile() as temporary:
            temporary.write(data)
            temporary.flush()
            identity = verify_member("case", Path(temporary.name))
        case_id = identity["caseId"]
        if case_id in cases:
            raise ValueError(f"Duplicate case ID in selected bundles: {case_id}")
        path = f"cases/{index:04d}.json"
        cases[case_id] = path
        records.append((path, "case", case_id, data, identity["bundleSha256"]))
    assigned_histories: set[str] = set()
    for source in history_paths:
        if source.stat().st_size > MAX_MEMBER:
            raise ValueError(f"Plant Case history exceeds 32 MiB: {source.name}")
        data = source.read_bytes()
        if len(data) > MAX_MEMBER:
            raise ValueError(f"Plant Case history exceeds 32 MiB: {source.name}")
        with tempfile.NamedTemporaryFile() as temporary:
            temporary.write(data)
            temporary.flush()
            identity = verify_member("history", Path(temporary.name))
        case_id = identity["caseId"]
        if case_id not in cases:
            raise ValueError(f"History has no matching bundle in this casebook: {case_id}")
        if case_id in assigned_histories:
            raise ValueError(f"More than one history was supplied for case {case_id}.")
        case_digest = next(record[4] for record in records if record[2] == case_id and record[1] == "case")
        if identity.get("latestBundleSha256", "").lower() != case_digest.lower():
            raise ValueError(f"History's latest revision is not the selected Plant Case bundle: {case_id}")
        assigned_histories.add(case_id)
        path = f"histories/{len(assigned_histories):04d}.json"
        records.append((path, "history", case_id, data, identity["latestBundleSha256"]))
    total = sum(len(data) for _, _, _, data, _ in records)
    if total > MAX_TOTAL:
        raise ValueError("Casebook contents exceed 256 MiB.")
    handoff = render_handoff([data for _, kind, _, data, _ in records if kind == "case"])
    if len(handoff) > MAX_MEMBER:
        raise ValueError("Generated shift handoff exceeds 32 MiB.")
    if total + len(handoff) > MAX_TOTAL:
        raise ValueError("Casebook contents including the shift handoff exceed 256 MiB.")
    manifest = {
        "schema": SCHEMA,
        "createdAt": created_at.isoformat().replace("+00:00", "Z"),
        "sourceBytesIncluded": False,
        "handoff": {"path": HANDOFF_PATH, "size": len(handoff), "sha256": sha256(handoff)},
        "entries": [{"path": path, "kind": kind, "caseId": case_id, "size": len(data), "sha256": sha256(data)}
                    for path, kind, case_id, data, _ in records],
    }
    manifest_bytes = (json.dumps(manifest, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n").encode()
    with tempfile.SpooledTemporaryFile(max_size=8 * 1024 * 1024) as temporary:
        with zipfile.ZipFile(temporary, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
            write_deterministic_zip(archive, "casebook-manifest.json", manifest_bytes, created_at)
            for path, _, _, data, _ in records:
                write_deterministic_zip(archive, path, data, created_at)
            write_deterministic_zip(archive, HANDOFF_PATH, handoff, created_at)
        temporary.seek(0)
        package = temporary.read()
    if len(package) > MAX_TOTAL:
        raise ValueError("Compressed casebook exceeds 256 MiB.")
    return package, manifest


def inspect_package(package_path: Path) -> tuple[dict, list[tuple[dict, bytes]]]:
    if package_path.stat().st_size > MAX_TOTAL:
        raise ValueError("Casebook exceeds 256 MiB.")
    with zipfile.ZipFile(package_path) as archive:
        infos = archive.infolist()
        if len(infos) > MAX_ENTRIES or len({info.filename for info in infos}) != len(infos):
            raise ValueError("Casebook has too many entries or duplicate paths.")
        names = {info.filename for info in infos}
        if "casebook-manifest.json" not in names:
            raise ValueError("Casebook manifest is missing.")
        if any(info.file_size > MAX_MEMBER for info in infos):
            raise ValueError("Casebook member exceeds 32 MiB.")
        total = sum(info.file_size for info in infos)
        if total > MAX_TOTAL:
            raise ValueError("Casebook contents exceed 256 MiB.")
        manifest = json.loads(archive.read("casebook-manifest.json"))
        if not isinstance(manifest, dict) or manifest.get("schema") != SCHEMA or manifest.get("sourceBytesIncluded") is not False:
            raise ValueError("Unsupported or malformed casebook manifest.")
        entries = manifest.get("entries")
        if not isinstance(entries, list) or not entries or len(entries) > 512:
            raise ValueError("Casebook manifest must contain at least one bounded entry.")
        expected = {"casebook-manifest.json"}
        handoff_record = manifest.get("handoff")
        if not isinstance(handoff_record, dict) or handoff_record.get("path") != HANDOFF_PATH or HANDOFF_PATH not in names:
            raise ValueError("Casebook shift handoff is missing or malformed.")
        handoff = archive.read(HANDOFF_PATH)
        if handoff_record.get("size") != len(handoff) or handoff_record.get("sha256") != sha256(handoff):
            raise ValueError("Casebook shift handoff integrity check failed.")
        expected.add(HANDOFF_PATH)
        items: list[tuple[dict, bytes]] = []
        seen_cases: set[str] = set()
        seen_histories: set[str] = set()
        case_digests: dict[str, str] = {}
        history_digests: dict[str, str] = {}
        for entry in entries:
            if not isinstance(entry, dict):
                raise ValueError("Casebook manifest entry is malformed.")
            path = safe_path(entry.get("path"))
            if path in expected or path not in names:
                raise ValueError("Casebook has duplicate or missing manifest paths.")
            kind, case_id = entry.get("kind"), entry.get("caseId")
            if kind not in ("case", "history") or not isinstance(case_id, str) or not case_id:
                raise ValueError("Casebook entry kind or case identity is invalid.")
            data = archive.read(path)
            if entry.get("size") != len(data) or entry.get("sha256") != sha256(data):
                raise ValueError(f"Casebook member integrity check failed: {path}")
            with tempfile.NamedTemporaryFile() as temporary:
                temporary.write(data)
                temporary.flush()
                identity = verify_member(kind, Path(temporary.name))
            if identity.get("caseId") != case_id:
                raise ValueError(f"Casebook member identity does not match manifest: {path}")
            if kind == "case":
                case_digests[case_id] = identity["bundleSha256"]
            else:
                history_digests[case_id] = identity["latestBundleSha256"]
            target = seen_cases if kind == "case" else seen_histories
            if case_id in target:
                raise ValueError(f"Duplicate {kind} entry for case {case_id}.")
            target.add(case_id)
            items.append((entry, data))
            expected.add(path)
        if names != expected or seen_cases != set(seen_histories).union(seen_cases):
            raise ValueError("Casebook contains unlisted members or an unmatched history.")
        if not seen_cases or not seen_histories.issubset(seen_cases):
            raise ValueError("Casebook history has no matching Plant Case bundle.")
        if any(history_digests[case_id].lower() != case_digests[case_id].lower()
               for case_id in history_digests):
            raise ValueError("Casebook history does not end at its included Plant Case bundle.")
        expected_handoff = render_handoff([data for entry, data in items if entry.get("kind") == "case"])
        if handoff != expected_handoff:
            raise ValueError("Casebook shift handoff does not match the included Plant Case bundles.")
        return manifest, items, handoff


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    pack = sub.add_parser("pack", help="Create one casebook from explicit bundle and history files.")
    pack.add_argument("--case", action="append", type=Path, required=True)
    pack.add_argument("--history", action="append", type=Path, default=[])
    pack.add_argument("--created-at", help="Fix the UTC creation time for byte-reproducible packaging (ISO 8601, whole seconds).")
    pack.add_argument("--output", type=Path, required=True)
    verify = sub.add_parser("verify", help="Verify every case, correction history, and archive member.")
    verify.add_argument("package", type=Path)
    extract = sub.add_parser("extract", help="Verify and extract case bundles and histories safely.")
    extract.add_argument("package", type=Path)
    extract.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    try:
        if args.command == "pack":
            if args.output.exists():
                raise ValueError("Refusing to overwrite an existing casebook output.")
            package, manifest = build_package(args.case, args.history, package_created_at(args.created_at))
            args.output.write_bytes(package)
            print(json.dumps({"status": "created", "cases": sum(e["kind"] == "case" for e in manifest["entries"]),
                              "histories": sum(e["kind"] == "history" for e in manifest["entries"]),
                              "source_bytes_included": False, "output": str(args.output)}))
            return 0
        manifest, items, handoff = inspect_package(args.package)
        if args.command == "extract":
            target = args.output_dir.resolve()
            if target.exists() and any(target.iterdir()):
                raise ValueError("Choose an empty output directory; existing files will not be overwritten.")
            target.mkdir(parents=True, exist_ok=True)
            for entry, data in items:
                destination = target / safe_path(entry["path"])
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(data)
            (target / HANDOFF_PATH).write_bytes(handoff)
        print(json.dumps({"status": "verified", "cases": sum(e["kind"] == "case" for e, _ in items),
                          "histories": sum(e["kind"] == "history" for e, _ in items),
                          "source_bytes_included": False,
                          **({"extracted_to": str(args.output_dir)} if args.command == "extract" else {})}))
        return 0
    except (OSError, ValueError, json.JSONDecodeError, zipfile.BadZipFile, subprocess.SubprocessError) as error:
        print(json.dumps({"status": "invalid", "error": str(error)}), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
