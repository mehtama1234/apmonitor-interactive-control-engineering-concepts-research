#!/usr/bin/env python3
"""Compile downstream plain-language publications directly from docs/lessons/*.md.

Single Source of Truth:
  docs/lessons/01-*.md .. 16-*.md

Compiled Outputs:
  1. docs/guide/PLAIN-LANGUAGE-COURSE-HANDBOOK.md
  2. data/exports/plain-language-lessons.json

Usage:
  python3 scripts/build_publications_from_lessons.py
  python3 scripts/build_publications_from_lessons.py --check
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import re
import sys

REPO_ROOT = Path(__file__).resolve().parents[1]
LESSONS_DIR = REPO_ROOT / "docs/lessons"
HANDBOOK_OUT = REPO_ROOT / "docs/guide/PLAIN-LANGUAGE-COURSE-HANDBOOK.md"
JSON_OUT = REPO_ROOT / "data/exports/plain-language-lessons.json"


def parse_lesson(path: Path) -> dict[str, object]:
    raw = path.read_text(encoding="utf-8")
    h1_match = re.search(r"^#\s+(.+)$", raw, flags=re.MULTILINE)
    limit_match = re.search(r"^\*\*Physical Limit:\*\*\s+(.+)$", raw, flags=re.MULTILINE)
    machine_match = re.search(r"^\*\*Real Machine:\*\*\s+(.+)$", raw, flags=re.MULTILINE)

    sections: dict[str, str] = {}
    parts = re.split(r"^##\s+(.+)$", raw, flags=re.MULTILINE)
    for i in range(1, len(parts), 2):
        heading = parts[i].strip()
        body = parts[i + 1].strip() if i + 1 < len(parts) else ""
        sections[heading] = body

    num = int(path.name.split("-", 1)[0])
    return {
        "order": num,
        "slug": path.stem,
        "source_path": str(path.relative_to(REPO_ROOT)),
        "source_sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "headline": h1_match.group(1).strip() if h1_match else path.stem,
        "physical_limit": limit_match.group(1).strip() if limit_match else "",
        "real_machine": machine_match.group(1).strip() if machine_match else "",
        "why_it_fails": sections.get("Why Does This Machine Fail?", ""),
        "why_retuning_fails": sections.get("Why Does Pushing Harder or Retuning Not Fix It?", ""),
        "blocking_limit": sections.get("Which Physical Limit Is Blocking the Machine?", ""),
        "what_moves_or_waits": sections.get("What Is Physically Moving or Waiting Inside the Machine?", ""),
        "measured_proof": sections.get("Measured Before-and-After Proof", ""),
        "disproof_test": sections.get("What Exact Test Would Prove This Explanation Wrong?", ""),
    }


def render_handbook(lessons: list[dict[str, object]]) -> str:
    lines = [
        "# Control Engineering from First Principles: Plain-Language Course Handbook",
        "",
        "**Source of Truth:** Compiled directly from the sixteen canonical first-principles lessons in `docs/lessons/`.",
        "**Prior Knowledge Assumed:** None. Every idea uses plain everyday words before any specialized name appears.",
        "**Evidence Basis:** Every measured result below matches the local Python simulations in `labs/` (`data/exports/lab-verification-results.json`).",
        "",
        "---",
        "",
        "## Every Automatic Machine Repeats Three Steps — And Fails When a Physical Limit Blocks Them",
        "",
        "Every physical machine changes over time.",
        "A heater warms a tank, a valve feeds a pipe, a battery charges a grid, and a steering wheel turns a car.",
        "Control engineering asks one practical question: **how do we steer a moving physical system safely to a goal when the outside world keeps pushing it off course?**",
        "",
        "Whenever a machine swings wildly, wastes energy, or crosses a safety limit, the cause is rarely mysterious.",
        "Across twenty industrial domains, every failure traces back to **six basic physical limits**.",
        "",
        "---",
        "",
        "## Six Physical Limits Explain Every Control Failure Across Twenty Industrial Domains",
        "",
        "1. **Missing Test Movement:** Quiet everyday logs hide how a machine responds when you move a valve on your own.",
        "2. **Missing or Late Readings:** Slow lab checks, noisy gauges, or drifting estimates leave blind gaps while the machine keeps moving.",
        "3. **Hard Physical Stops:** Valves stop at 0% or 100%, metal walls have heat ceilings, and backup rules cannot wait to unwind drifted memory.",
        "4. **Waiting and Travel Time:** Fluid, heat, and sensor readings take real seconds or minutes to travel down a pipe before reaction starts.",
        "5. **Two Moves Pulling Together:** Shared pipes, return loops, and rising vehicle speed couple independent actions into one growing wave.",
        "6. **Wrong Short-Term Goal:** Holding one fixed target wastes energy, while chasing peak prices empties emergency reserves before an outage.",
        "",
        "---",
        "",
        "## Sixteen Physical Mechanisms Compiled From Canonical Lessons",
        "",
    ]

    for item in lessons:
        num = int(item["order"])
        lines.extend([
            f"### Unit {num:02d}: {item['headline']}",
            f"- **Core Limit:** {item['physical_limit']}.",
            f"- **Plain Principle:** {item['why_it_fails']}",
            f"- **Measured Proof:** {item['measured_proof']}",
            f"- **Disproof Test:** {item['disproof_test']}",
            f"- **Canonical Source:** `{item['source_path']}`",
            "",
        ])

    lines.extend([
        "---",
        "",
        "## Verify Every Physical Claim Live With Sliders, Diagnostic Exams, and Read-Only Tools",
        "",
        "1. **Read one canonical lesson at a time** in `docs/lessons/` or on `/learn` and trace the five plain why questions.",
        "2. **Test the physics live** using the interactive sliders on `/projects` or run `python3 labs/run_all_labs.py --no-write` locally.",
        "3. **Check your judgment** on eight unseen plant cases on `/assessment`.",
        "4. **Inspect the read-only software** on `/platform` and `/studio` — every check reads plant records with zero valve-write commands.",
        "",
    ])
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="Compile handbook and JSON manifest from canonical docs/lessons/*.md.")
    parser.add_argument("--check", action="store_true", help="Verify compiled outputs match docs/lessons/*.md without writing.")
    args = parser.parse_args()

    lesson_paths = sorted(LESSONS_DIR.glob("[0-9][0-9]-*.md"))
    if len(lesson_paths) != 16:
        print(f"Expected 16 canonical lesson files in {LESSONS_DIR}, found {len(lesson_paths)}", file=sys.stderr)
        return 1

    lessons = [parse_lesson(p) for p in lesson_paths]
    handbook_md = render_handbook(lessons)
    payload = {
        "schema": "control-os.plain-language-lessons.v1",
        "lesson_count": len(lessons),
        "source_dir": "docs/lessons",
        "lessons": lessons,
    }
    json_text = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"

    if args.check:
        ok = True
        if not HANDBOOK_OUT.is_file() or HANDBOOK_OUT.read_text(encoding="utf-8") != handbook_md:
            print(f"OUT OF SYNC: {HANDBOOK_OUT.relative_to(REPO_ROOT)} (run scripts/build_publications_from_lessons.py)", file=sys.stderr)
            ok = False
        if not JSON_OUT.is_file() or JSON_OUT.read_text(encoding="utf-8") != json_text:
            print(f"OUT OF SYNC: {JSON_OUT.relative_to(REPO_ROOT)} (run scripts/build_publications_from_lessons.py)", file=sys.stderr)
            ok = False
        if ok:
            print(f"Verified canonical sync: {len(lessons)} lessons -> handbook + JSON manifest")
        return 0 if ok else 1

    HANDBOOK_OUT.parent.mkdir(parents=True, exist_ok=True)
    JSON_OUT.parent.mkdir(parents=True, exist_ok=True)
    HANDBOOK_OUT.write_text(handbook_md, encoding="utf-8")
    JSON_OUT.write_text(json_text, encoding="utf-8")
    print(f"Compiled {len(lessons)} canonical lessons -> {HANDBOOK_OUT.relative_to(REPO_ROOT)} & {JSON_OUT.relative_to(REPO_ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
