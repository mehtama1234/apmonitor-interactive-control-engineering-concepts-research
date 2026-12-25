#!/usr/bin/env python3
"""Package the Control OS Conference Handout Kit with deterministic SHA-256 manifest.

Usage:
  python3 scripts/export_conference_kit.py --check
  python3 scripts/export_conference_kit.py --out /tmp/control-os-conference-kit
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import sys

REPO_ROOT = Path(__file__).resolve().parents[1]

KIT_FILES = [
    ("whitepaper/CONTROL-ENGINEERING-FIRST-PRINCIPLES-WHITEPAPER.md", "docs/whitepaper/CONTROL-ENGINEERING-FIRST-PRINCIPLES-WHITEPAPER.md"),
    ("slides/CONTROL-OS-CONFERENCE-KEYNOTE-DECK.md", "docs/slides/CONTROL-OS-CONFERENCE-KEYNOTE-DECK.md"),
    ("slides/CONTROL-OS-MARKET-SOTA-INVESTOR-DECK.md", "docs/slides/CONTROL-OS-MARKET-SOTA-INVESTOR-DECK.md"),
    ("strategy/SOTA-STARTUP-PATENT-LANDSCAPE.md", "docs/strategy/SOTA-STARTUP-PATENT-LANDSCAPE.md"),
    ("guide/PLAIN-LANGUAGE-COURSE-HANDBOOK.md", "docs/guide/PLAIN-LANGUAGE-COURSE-HANDBOOK.md"),
    ("guide/plain-language-lessons.json", "data/exports/plain-language-lessons.json"),
    ("evidence/lab-verification-results.json", "data/exports/lab-verification-results.json"),
    ("deployment/PRODUCTION-DEPLOYMENT.md", "platform/docs/PRODUCTION-DEPLOYMENT.md"),
]


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build_manifest() -> dict[str, object]:
    entries = []
    for dest_rel, src_rel in KIT_FILES:
        src = REPO_ROOT / src_rel
        if not src.is_file():
            raise FileNotFoundError(f"Required conference kit artifact missing: {src_rel}")
        entries.append({
            "bundle_path": dest_rel,
            "source_path": src_rel,
            "bytes": src.stat().st_size,
            "sha256": sha256_file(src),
        })
    entries.sort(key=lambda item: str(item["bundle_path"]))
    body = {
        "schema": "control-os.conference-kit.v1",
        "authority_boundary": "Read-only engineering course, whitepaper, keynote deck, and Zero-GPU lab evidence. Individual MML packets remain draft_awaiting_meaning_review until human Meaning Review.",
        "files": entries,
    }
    digest = hashlib.sha256(
        json.dumps(body, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    return {**body, "manifest_sha256": digest}


def main() -> int:
    parser = argparse.ArgumentParser(description="Build or verify the SHA-256 sealed Control OS Conference Kit.")
    parser.add_argument("--check", action="store_true", help="Verify all required artifacts exist and print manifest JSON without writing.")
    parser.add_argument("--out", type=Path, help="Output directory to write the portable conference kit.")
    args = parser.parse_args()

    manifest = build_manifest()
    if args.check or not args.out:
        print(json.dumps(manifest, indent=2))
        return 0

    out_dir: Path = args.out.resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    for dest_rel, src_rel in KIT_FILES:
        dest = out_dir / dest_rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(REPO_ROOT / src_rel, dest)

    (out_dir / "MANIFEST.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Exported Control OS Conference Kit ({len(KIT_FILES)} artifacts, SHA-256 {manifest['manifest_sha256'][:12]}…) -> {out_dir}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
