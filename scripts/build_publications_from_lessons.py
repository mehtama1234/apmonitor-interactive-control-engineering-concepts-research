#!/usr/bin/env python3
"""Pull downstream plain-language publications directly from handcrafted docs/lessons/*.md.

Single Source of Truth (16 individually handcrafted deep-why essays):
  docs/lessons/01-*.md .. 16-*.md

Downstream Synced Outputs:
  1. docs/guide/PLAIN-LANGUAGE-COURSE-HANDBOOK.md
  2. data/exports/plain-language-lessons.json
  3. Canonical 16-unit evidence block inside docs/whitepaper/CONTROL-ENGINEERING-FIRST-PRINCIPLES-WHITEPAPER.md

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
WHITEPAPER_PATH = REPO_ROOT / "docs/whitepaper/CONTROL-ENGINEERING-FIRST-PRINCIPLES-WHITEPAPER.md"

WP_START = "<!-- BEGIN:CANONICAL_LESSONS_TABLE -->"
WP_END = "<!-- END:CANONICAL_LESSONS_TABLE -->"


def first_sentence(text: str) -> str:
    cleaned = " ".join(
        line.strip().lstrip("- ").strip()
        for line in text.splitlines()
        if line.strip() and not line.strip().startswith("#")
    )
    parts = re.split(r"(?<=[.!?])\s+", cleaned)
    return parts[0].strip() if parts else cleaned


def parse_lesson(path: Path) -> dict[str, object]:
    raw = path.read_text(encoding="utf-8")
    h1_match = re.search(r"^#\s+(.+)$", raw, flags=re.MULTILINE)
    limit_match = re.search(r"^\*\*Physical Limit:\*\*\s+(.+)$", raw, flags=re.MULTILINE)
    machine_match = re.search(r"^\*\*Real Machine:\*\*\s+(.+)$", raw, flags=re.MULTILINE)
    lab_match = re.search(r"^\*\*Lab Proof:\*\*\s+`?([^`\n]+)`?$", raw, flags=re.MULTILINE)

    sections: list[tuple[str, str]] = []
    parts = re.split(r"^##\s+(.+)$", raw, flags=re.MULTILINE)
    for i in range(1, len(parts), 2):
        heading = parts[i].strip()
        body = parts[i + 1].strip() if i + 1 < len(parts) else ""
        sections.append((heading, body))

    start_from_scratch = ""
    why_chain: list[dict[str, str]] = []
    measured_proof = ""
    disproof_test = ""

    for heading, body in sections:
        lower_h = heading.lower()
        if lower_h.startswith("start from scratch"):
            start_from_scratch = body
        elif lower_h.startswith("why ") and heading.endswith("?"):
            why_chain.append({"question": heading, "answer": body})
        elif lower_h.startswith("measured before-and-after proof"):
            measured_proof = body
        elif "prove this" in lower_h and "wrong" in lower_h:
            disproof_test = body

    num = int(path.name.split("-", 1)[0])
    proof_bullets = [
        line.strip()[2:].strip()
        for line in measured_proof.splitlines()
        if line.strip().startswith("- ")
    ]
    proof_summary = " ".join(proof_bullets) if proof_bullets else measured_proof.replace("\n", " ")

    return {
        "order": num,
        "slug": path.stem,
        "source_path": str(path.relative_to(REPO_ROOT)),
        "source_sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "word_count": len(raw.split()),
        "headline": h1_match.group(1).strip() if h1_match else path.stem,
        "physical_limit": limit_match.group(1).strip() if limit_match else "",
        "real_machine": machine_match.group(1).strip() if machine_match else "",
        "lab_proof": lab_match.group(1).strip() if lab_match else "",
        "start_from_scratch": start_from_scratch,
        "why_chain": why_chain,
        "measured_proof": measured_proof,
        "proof_summary": proof_summary,
        "disproof_test": disproof_test,
    }


def render_handbook(lessons: list[dict[str, object]]) -> str:
    lines = [
        "# Control Engineering from First Principles: Plain-Language Course Handbook",
        "",
        "**Source of Truth:** Pulled directly from the sixteen handcrafted first-principles essays in `docs/lessons/`.",
        "**Prior Knowledge Assumed:** None. Every lesson starts from scratch in plain everyday words before any specialized name appears.",
        "**Evidence Basis:** Every measured result matches the local Python simulations in `labs/` (`data/exports/lab-verification-results.json`).",
        "",
        "---",
        "",
        "## Every Automatic Machine Repeats Three Steps — And Fails When a Physical Limit Blocks Them",
        "",
        "Every physical machine changes over time.",
        "A heater warms a tank, a valve feeds a pipe, a battery supports a grid, and a steering wheel turns a car.",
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
        "## Sixteen First-Principles Deep-Why Units Pulled Directly From Canonical Essays",
        "",
    ]

    for item in lessons:
        num = int(item["order"])
        why_chain = item["why_chain"]
        first_why = why_chain[0] if isinstance(why_chain, list) and why_chain else {"question": "", "answer": ""}
        proof_bullets = [
            line.strip()[2:].strip()
            for line in str(item["measured_proof"]).splitlines()
            if line.strip().startswith("- ")
        ]
        lines.extend([
            f"### Unit {num:02d}: {item['headline']}",
            f"- **Core Limit:** {item['physical_limit']}.",
            f"- **Real Machine:** {item['real_machine']}.",
            f"- **Plain Principle:** {first_sentence(str(first_why['answer']))}",
            f"- **Deep Why Questions Answered ({len(why_chain)}):** " + " · ".join(f"*{q['question']}*" for q in why_chain),
        ])
        for pb in proof_bullets:
            lines.append(f"- **Measured Result:** {pb}")
        lines.extend([
            f"- **Disproof Test:** {first_sentence(str(item['disproof_test']))}",
            f"- **Full Handcrafted Essay:** `{item['source_path']}`",
            "",
        ])

    lines.extend([
        "---",
        "",
        "## Verify Every Physical Claim Live With Sliders, Diagnostic Exams, and Read-Only Tools",
        "",
        "1. **Read any full handcrafted essay** in `docs/lessons/` or on `/learn` and walk through all five deep why questions.",
        "2. **Test the physics live** using the interactive sliders on `/projects` or run `python3 labs/run_all_labs.py --no-write` locally.",
        "3. **Check your judgment** on eight unseen plant cases on `/assessment`.",
        "4. **Inspect the read-only software** on `/platform` and `/studio` — every check reads plant records with zero valve-write commands.",
        "",
    ])
    return "\n".join(lines)


def render_whitepaper_table(lessons: list[dict[str, object]]) -> str:
    rows = [
        WP_START,
        "| # | Handcrafted Lesson & Real Machine | Physical Limit | Measured Before-and-After Result |",
        "| --- | --- | --- | --- |",
    ]
    for item in lessons:
        num = int(item["order"])
        headline = str(item["headline"]).replace("|", "/")
        limit = str(item["physical_limit"]).replace("|", "/")
        proof = str(item["proof_summary"]).replace("|", "/")
        rows.append(f"| {num:02d} | {headline} (`{item['source_path']}`) | {limit} | {proof} |")
    rows.append(WP_END)
    return "\n".join(rows)


def sync_whitepaper(lessons: list[dict[str, object]]) -> str:
    raw = WHITEPAPER_PATH.read_text(encoding="utf-8")
    table_block = render_whitepaper_table(lessons)
    if WP_START in raw and WP_END in raw:
        pattern = re.compile(re.escape(WP_START) + r".*?" + re.escape(WP_END), flags=re.DOTALL)
        return pattern.sub(table_block, raw, count=1)
    # First-time anchor wrap around the existing 16-row evidence table
    table_pattern = re.compile(r"\| # \| Real Physical Problem \|.*?(?=\n---)", flags=re.DOTALL)
    if not table_pattern.search(raw):
        raise ValueError(f"Could not locate 16-row evidence table in {WHITEPAPER_PATH}")
    return table_pattern.sub(table_block, raw, count=1)


def main() -> int:
    parser = argparse.ArgumentParser(description="Pull handbook, JSON manifest, and whitepaper table from canonical docs/lessons/*.md.")
    parser.add_argument("--check", action="store_true", help="Verify downstream outputs match docs/lessons/*.md without writing.")
    args = parser.parse_args()

    lesson_paths = sorted(LESSONS_DIR.glob("[0-9][0-9]-*.md"))
    if len(lesson_paths) != 16:
        print(f"Expected 16 canonical lesson files in {LESSONS_DIR}, found {len(lesson_paths)}", file=sys.stderr)
        return 1

    lessons = [parse_lesson(p) for p in lesson_paths]
    handbook_md = render_handbook(lessons)
    whitepaper_md = sync_whitepaper(lessons)
    payload = {
        "schema": "control-os.plain-language-lessons.v2",
        "lesson_count": len(lessons),
        "source_dir": "docs/lessons",
        "lessons": lessons,
    }
    json_text = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"

    if args.check:
        ok = True
        for out_path, expected in (
            (HANDBOOK_OUT, handbook_md),
            (JSON_OUT, json_text),
            (WHITEPAPER_PATH, whitepaper_md),
        ):
            if not out_path.is_file() or out_path.read_text(encoding="utf-8") != expected:
                print(f"OUT OF SYNC: {out_path.relative_to(REPO_ROOT)} (run scripts/build_publications_from_lessons.py)", file=sys.stderr)
                ok = False
        if not ok:
            return 1
        print(f"Verified canonical sync: 16 handcrafted lessons -> handbook + whitepaper table + JSON manifest")
        return 0

    HANDBOOK_OUT.write_text(handbook_md, encoding="utf-8")
    JSON_OUT.parent.mkdir(parents=True, exist_ok=True)
    JSON_OUT.write_text(json_text, encoding="utf-8")
    WHITEPAPER_PATH.write_text(whitepaper_md, encoding="utf-8")
    print(f"Synced 16 handcrafted lessons -> {HANDBOOK_OUT.relative_to(REPO_ROOT)}, {WHITEPAPER_PATH.relative_to(REPO_ROOT)} & {JSON_OUT.relative_to(REPO_ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
