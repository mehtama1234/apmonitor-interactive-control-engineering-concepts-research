"""Pinned source set that defines prospective shadow-study scoring and case verification."""

import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
MANIFEST_PATH = Path(__file__).resolve()
ANALYSIS_COMPONENTS = (
    "platform/frontend/tests/score_shadow_reviews.py",
    "platform/frontend/tests/freeze_shadow_protocol.py",
    "platform/frontend/tools/verify-plant-case.mjs",
    "platform/frontend/tools/study-audit-package.py",
    "platform/frontend/tools/reproducible_zip.py",
    "platform/frontend/package.json",
    "platform/frontend/package-lock.json",
    "platform/frontend/next.config.mjs",
    "platform/frontend/tsconfig.json",
)


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def analysis_identity() -> dict:
    frontend_source_root = ROOT / "platform/frontend/src"
    frontend_sources = sorted(
        path.relative_to(ROOT).as_posix() for path in frontend_source_root.rglob("*")
        if path.is_file()
    )
    component_paths = [*ANALYSIS_COMPONENTS, *frontend_sources]
    components = [{"path": relative, "sha256": sha256(ROOT / relative)} for relative in component_paths]
    return {
        "sha256": sha256(ROOT / "platform/frontend/tests/score_shadow_reviews.py"),
        "components": components,
        "component_manifest_sha256": sha256(MANIFEST_PATH),
    }


def verify_analysis_identity(recorded: object) -> None:
    if not isinstance(recorded, dict):
        raise ValueError("Protocol freeze is missing its analysis identity")
    current = analysis_identity()
    if recorded.get("sha256") != current["sha256"]:
        raise ValueError("Scorer code differs from the version recorded in the protocol freeze")
    if recorded.get("component_manifest_sha256") != current["component_manifest_sha256"]:
        raise ValueError("Analysis dependency manifest differs from the protocol freeze; freeze again")
    stored = recorded.get("components")
    if not isinstance(stored, list) or stored != current["components"]:
        raise ValueError("Scoring or Plant Case audit code differs from the protocol freeze; freeze again")
