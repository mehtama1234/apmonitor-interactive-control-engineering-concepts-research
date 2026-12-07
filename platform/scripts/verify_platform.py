#!/usr/bin/env python3
"""Run the complete local Control OS acceptance sequence and write a receipt."""

from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import time


ROOT = Path(__file__).resolve().parents[2]
PLATFORM = ROOT / "platform"
DEFAULT_REPORT = PLATFORM / "verification" / "full-platform-acceptance.json"
RELEASE_MANIFEST = PLATFORM / "frontend" / "out" / "control-os-release-manifest.json"
# Build the container images while the workspace has its most headroom; browser
# builds and evidence replays generate additional files that can exhaust Docker's
# snapshot storage if the disk-heavy compose check is delayed until the end.
STEPS = ("test-dependencies", "test-compose", "test", "test-browser", "test-evidence", "release-artifact")


def now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def git(*args: str) -> str:
    result = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True)
    return result.stdout.strip()


def source_snapshot() -> str:
    """Hash tracked and non-ignored files by path and content, excluding generated build trees."""
    paths = git("ls-files", "-z", "--cached", "--others", "--exclude-standard").split("\0")
    digest = hashlib.sha256()
    for relative in sorted(path for path in paths if path):
        path = ROOT / relative
        digest.update(relative.encode("utf-8", errors="surrogateescape") + b"\0")
        if path.is_symlink():
            digest.update(b"symlink\0" + os.readlink(path).encode("utf-8", errors="surrogateescape"))
        elif path.is_file():
            digest.update(b"file\0")
            with path.open("rb") as stream:
                for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                    digest.update(chunk)
        else:
            digest.update(b"missing\0")
    return digest.hexdigest()


def write_report(path: Path, report: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def run(report_path: Path) -> int:
    report_path = report_path.resolve()
    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    log_dir = report_path.parent / "acceptance-logs" / run_id
    log_dir.mkdir(parents=True, exist_ok=True)
    revision = git("rev-parse", "HEAD")
    dirty = bool(git("status", "--porcelain", "--untracked-files=all"))
    before = source_snapshot()
    environment = os.environ.copy()
    environment["CONTROL_OS_BUILD_REVISION"] = revision
    if not environment.get("BUILD_CA_BUNDLE_FILE"):
        proxy_ca = environment.get("CODEX_PROXY_CERT")
        if proxy_ca and Path(proxy_ca).is_file():
            environment["BUILD_CA_BUNDLE_FILE"] = proxy_ca
    report = {
        "schema": "control-os.full-platform-acceptance.v1",
        "run_id": run_id,
        "started_at": now(),
        "finished_at": None,
        "status": "running",
        "source_revision": revision,
        "worktree_dirty_at_start": dirty,
        "source_tree_sha256_at_start": before,
        "source_tree_sha256_at_end": None,
        "release_artifact": None,
        "steps": [],
        "limits": [
            "A dirty worktree is identified by its source-tree digest; source_revision names its base commit.",
            "Passing checks establish repository software behavior only, not site approval or field effectiveness.",
            "This local acceptance receipt is not signed and does not authenticate its creator.",
        ],
    }
    write_report(report_path, report)
    for index, target in enumerate(STEPS, 1):
        log_path = log_dir / f"{index:02d}-{target}.log"
        command = ["make", "-C", str(PLATFORM), target]
        started = time.monotonic()
        print(f"[{index}/{len(STEPS)}] Running {target}; log: {log_path}", flush=True)
        with log_path.open("wb") as log:
            result = subprocess.run(command, cwd=ROOT, env=environment, stdout=log,
                                    stderr=subprocess.STDOUT, check=False)
        duration = round(time.monotonic() - started, 3)
        entry = {"name": target, "command": command, "exit_code": result.returncode,
                 "status": "passed" if result.returncode == 0 else "failed",
                 "duration_seconds": duration, "log": str(log_path.relative_to(report_path.parent)),
                 "log_sha256": hashlib.sha256(log_path.read_bytes()).hexdigest(),
                 "log_bytes": log_path.stat().st_size}
        report["steps"].append(entry)
        print(f"[{index}/{len(STEPS)}] {target}: {entry['status']} ({duration:.1f}s)", flush=True)
        if result.returncode:
            # The workflow uploads acceptance artifacts only after this gate succeeds. Show a
            # bounded tail here so failed CI runs still expose the command's actual error.
            try:
                log_text = log_path.read_text(encoding="utf-8", errors="replace")
            except OSError as error:
                log_text = f"Could not read captured log: {error}"
            print(f"--- {target} log tail (last 12000 characters) ---", flush=True)
            print(log_text[-12000:], flush=True)
            report["status"] = "failed"
            break
        write_report(report_path, report)

    after = source_snapshot()
    report["source_tree_sha256_at_end"] = after
    report["source_tree_stable"] = before == after
    if report["status"] == "running" and len(report["steps"]) == len(STEPS):
        try:
            manifest_bytes = RELEASE_MANIFEST.read_bytes()
            release = json.loads(manifest_bytes)
            if release.get("source_revision") != revision or release.get("frontend_revision_embedded") is not True:
                raise ValueError("Offline release revision does not match the acceptance checkout.")
            report["release_artifact"] = {
                "manifest_path": str(RELEASE_MANIFEST.relative_to(ROOT)),
                "manifest_sha256": hashlib.sha256(manifest_bytes).hexdigest(),
                "source_revision": release["source_revision"],
                "frontend_revision_embedded": release["frontend_revision_embedded"],
                "frontend_version": release["frontend_version"],
                "files_verified": len(release["files"]),
                "dependency_inputs": release["dependency_inputs"],
            }
        except (OSError, json.JSONDecodeError, KeyError, TypeError, ValueError) as error:
            report["failure_reason"] = f"Offline release receipt could not be bound to acceptance: {error}"
            report["status"] = "failed"
    if report["status"] == "running":
        report["status"] = "passed" if before == after and len(report["steps"]) == len(STEPS) else "failed"
    elif before != after:
        report["failure_reason"] = "Tracked or non-ignored source files changed during acceptance."
    report["finished_at"] = now()
    write_report(report_path, report)
    print(json.dumps({"status": report["status"], "report": str(report_path),
                      "source_revision": revision, "worktree_dirty_at_start": dirty,
                      "steps": [{"name": step["name"], "status": step["status"]} for step in report["steps"]]}, indent=2))
    return 0 if report["status"] == "passed" else 1


def main() -> int:
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, default=DEFAULT_REPORT,
                        help=f"JSON receipt output path (default: {DEFAULT_REPORT.relative_to(ROOT)})")
    args = parser.parse_args()
    return run(args.report)


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, subprocess.SubprocessError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        raise SystemExit(1)
