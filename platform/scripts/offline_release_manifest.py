"""Create and verify the hash manifest for a static Control OS release."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
from typing import Any


SCHEMA = "control-os.offline-studio-release.v1"
MANIFEST_NAME = "control-os-release-manifest.json"
DEPENDENCY_INPUTS = (
    "platform/frontend/package.json",
    "platform/frontend/package-lock.json",
    "platform/backend/pyproject.toml",
    "platform/backend/uv.lock",
    "platform/backend/requirements-runtime.txt",
)
SHA256 = re.compile(r"[a-f0-9]{64}")
REVISION = re.compile(r"[a-f0-9]{40}")


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _revision_is_valid(value: object) -> bool:
    return isinstance(value, str) and (value in {"unreleased", "test-only"} or REVISION.fullmatch(value) is not None)


def _artifact_files(artifact_root: Path) -> list[dict[str, Any]]:
    entries = []
    for path in sorted(artifact_root.rglob("*"), key=lambda p: p.relative_to(artifact_root).as_posix()):
        if path.is_symlink():
            raise ValueError(f"Release artifact contains a symbolic link: {path.relative_to(artifact_root).as_posix()}")
        if not path.is_file():
            continue
        relative = path.relative_to(artifact_root).as_posix()
        if relative == MANIFEST_NAME:
            continue
        entries.append({"path": relative, "size": path.stat().st_size, "sha256": sha256_file(path)})
    if not entries:
        raise ValueError("Release artifact directory contains no files")
    return entries


def _revision_is_embedded(artifact_root: Path, revision: str) -> bool:
    if revision == "unreleased":
        return False
    for path in (artifact_root / "_next" / "static").rglob("*.js"):
        if path.is_file() and not path.is_symlink() and revision.encode("ascii") in path.read_bytes():
            return True
    return False


def create_manifest(artifact_directory: str | Path, repository_root: str | Path, revision: str) -> dict[str, Any]:
    artifact_root = Path(artifact_directory).resolve()
    repository = Path(repository_root).resolve()
    if not artifact_root.is_dir():
        raise ValueError("Release artifact directory does not exist")
    if not _revision_is_valid(revision):
        raise ValueError("Revision must be a full 40-character commit SHA, 'test-only', or 'unreleased'")

    files = _artifact_files(artifact_root)
    revision_embedded = _revision_is_embedded(artifact_root, revision)
    if revision != "unreleased" and not revision_embedded:
        raise ValueError("Build revision is not embedded in the static JavaScript output")

    dependency_inputs = []
    for relative in DEPENDENCY_INPUTS:
        path = repository / relative
        if not path.is_file():
            raise ValueError(f"Required dependency input is missing: {relative}")
        dependency_inputs.append({"path": relative, "sha256": sha256_file(path)})

    try:
        package = json.loads((repository / DEPENDENCY_INPUTS[0]).read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        raise ValueError("Frontend package metadata is invalid") from exc
    if not isinstance(package, dict) or not isinstance(package.get("version"), str):
        raise ValueError("Frontend package metadata has no version")

    manifest = {
        "schema": SCHEMA,
        "source_revision": revision,
        "frontend_revision_embedded": revision_embedded,
        "frontend_version": package["version"],
        "dependency_inputs": dependency_inputs,
        "files": files,
        "limits": [
            "SHA-256 detects changed files but does not authenticate the publisher or prove that the manifest is signed.",
            "The static application contains bundled public and synthetic examples, not site historian data.",
            "Runtime API sharing still follows the app's explicit consent and HTTPS controls; this manifest does not certify deployment settings.",
            "Build and replay results are software evidence, not evidence of plant usefulness, safety, or field efficacy.",
        ],
    }
    target = artifact_root / MANIFEST_NAME
    temporary = target.with_name(target.name + ".tmp")
    temporary.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(temporary, target)
    return manifest


def _validate_manifest_shape(manifest: object) -> dict[str, Any]:
    if not isinstance(manifest, dict) or manifest.get("schema") != SCHEMA:
        raise ValueError("Unsupported release manifest schema")
    if not _revision_is_valid(manifest.get("source_revision")):
        raise ValueError("Release manifest contains an invalid source revision")
    if not isinstance(manifest.get("frontend_revision_embedded"), bool) or \
            manifest["frontend_revision_embedded"] != (manifest["source_revision"] != "unreleased"):
        raise ValueError("Release manifest revision embedding state is inconsistent")
    if not isinstance(manifest.get("frontend_version"), str) or not manifest["frontend_version"]:
        raise ValueError("Release manifest is missing its frontend version")
    if not isinstance(manifest.get("limits"), list) or not all(isinstance(value, str) for value in manifest["limits"]):
        raise ValueError("Release manifest limits are invalid")

    dependency_inputs = manifest.get("dependency_inputs")
    if not isinstance(dependency_inputs, list) or [item.get("path") for item in dependency_inputs if isinstance(item, dict)] != list(DEPENDENCY_INPUTS):
        raise ValueError("Release manifest dependency inputs are invalid")
    for item in dependency_inputs:
        if not isinstance(item, dict) or set(item) != {"path", "sha256"} or not isinstance(item.get("sha256"), str) or not SHA256.fullmatch(item["sha256"]):
            raise ValueError("Release manifest dependency input digest is invalid")

    files = manifest.get("files")
    if not isinstance(files, list) or not files:
        raise ValueError("Release manifest has no files")
    paths = []
    for item in files:
        if not isinstance(item, dict) or set(item) != {"path", "size", "sha256"}:
            raise ValueError("Release manifest file entry is invalid")
        relative = item.get("path")
        if not isinstance(relative, str) or "\\" in relative:
            raise ValueError("Release manifest path is invalid")
        path = PurePosixPath(relative)
        if path.is_absolute() or not path.parts or any(part in {"", ".", ".."} for part in path.parts) or relative == MANIFEST_NAME:
            raise ValueError("Release manifest path escapes or conflicts with the artifact root")
        if not isinstance(item.get("size"), int) or item["size"] < 0 or not isinstance(item.get("sha256"), str) or not SHA256.fullmatch(item["sha256"]):
            raise ValueError("Release manifest file metadata is invalid")
        paths.append(relative)
    if paths != sorted(set(paths)):
        raise ValueError("Release manifest file paths must be unique and sorted")
    return manifest


def verify_manifest(artifact_directory: str | Path, repository_root: str | Path | None = None) -> dict[str, Any]:
    artifact_root = Path(artifact_directory).resolve()
    manifest_path = artifact_root / MANIFEST_NAME
    if not artifact_root.is_dir():
        raise ValueError("Release artifact directory does not exist")
    if manifest_path.is_symlink():
        raise ValueError("Release manifest cannot be a symbolic link")
    try:
        manifest = _validate_manifest_shape(json.loads(manifest_path.read_text(encoding="utf-8")))
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        raise ValueError("Release manifest is unreadable") from exc

    expected = {entry["path"]: entry for entry in manifest["files"]}
    actual = {entry["path"]: entry for entry in _artifact_files(artifact_root)}
    missing = sorted(set(expected) - set(actual))
    unexpected = sorted(set(actual) - set(expected))
    mismatches = []
    for relative in sorted(set(expected) & set(actual)):
        if expected[relative] != actual[relative]:
            mismatches.append(relative)
    if missing or unexpected or mismatches:
        raise ValueError(f"Release files differ from manifest (missing={missing}, unexpected={unexpected}, mismatched={mismatches})")

    revision = manifest["source_revision"]
    if revision != "unreleased" and not _revision_is_embedded(artifact_root, revision):
        raise ValueError("Recorded source revision is absent from the static JavaScript output")

    dependency_status = "not_checked"
    if repository_root is not None:
        repository = Path(repository_root).resolve()
        dependency_mismatches = []
        for item in manifest["dependency_inputs"]:
            path = repository / item["path"]
            if not path.is_file() or sha256_file(path) != item["sha256"]:
                dependency_mismatches.append(item["path"])
        if dependency_mismatches:
            raise ValueError(f"Dependency inputs differ from manifest: {dependency_mismatches}")
        dependency_status = "verified"
    return {
        "status": "verified",
        "source_revision": revision,
        "frontend_version": manifest["frontend_version"],
        "files_verified": len(expected),
        "dependency_inputs": dependency_status,
        "publisher_authenticated": False,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    create = commands.add_parser("create", help="write a release manifest into a static export")
    create.add_argument("--artifact-dir", required=True)
    create.add_argument("--repository-root", required=True)
    create.add_argument("--revision", required=True)
    verify = commands.add_parser("verify", help="verify static files and optionally the matching checkout's lock inputs")
    verify.add_argument("--artifact-dir", required=True)
    verify.add_argument("--repository-root")
    args = parser.parse_args()
    try:
        if args.command == "create":
            manifest = create_manifest(args.artifact_dir, args.repository_root, args.revision)
            report = {"status": "created", "source_revision": manifest["source_revision"],
                      "files": len(manifest["files"]), "manifest": MANIFEST_NAME}
        else:
            report = verify_manifest(args.artifact_dir, args.repository_root)
        print(json.dumps(report, indent=2))
        return 0
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
