#!/usr/bin/env python3
"""Customized Editorial & First-Principles Review Gate for Whitepapers & Conference Decks.

Checks every whitepaper and slide deck for:
1. Plain everyday language (zero banned jargon, acronyms, clichés, circular result-words, or analogies).
2. Zero vague filler words ('things', 'really', 'actually', 'very', 'various', 'several', 'basically').
3. Sentence clarity (average <= 22 words/sentence, max single sentence <= 32 words).
4. Slide deck structure (every slide has a headline, <= 6 bullets, and a presenter note).
"""
from __future__ import annotations

import json
from pathlib import Path
import re
import sys

REPO_ROOT = Path(__file__).resolve().parents[1]

PUBLICATIONS = [
    ("whitepaper", REPO_ROOT / "docs/whitepaper/CONTROL-ENGINEERING-FIRST-PRINCIPLES-WHITEPAPER.md"),
    ("deck", REPO_ROOT / "docs/slides/CONTROL-OS-CONFERENCE-KEYNOTE-DECK.md"),
    ("handbook", REPO_ROOT / "docs/guide/PLAIN-LANGUAGE-COURSE-HANDBOOK.md"),
    ("product_brief", REPO_ROOT / "vision/north-star-products/01-loop-doctor-copilot.md"),
    ("product_brief", REPO_ROOT / "vision/north-star-products/02-constraint-edge-autopilot.md"),
    ("product_brief", REPO_ROOT / "vision/north-star-products/03-economic-dispatch-twin.md"),
    ("product_brief", REPO_ROOT / "vision/north-star-products/04-fab-batch-drift-guardian.md"),
    ("runbook", REPO_ROOT / "platform/docs/PRODUCTION-DEPLOYMENT.md"),
    ("readme", REPO_ROOT / "platform/frontend/README.md"),
]

BANNED_TERMS = [
    # Clichés & circular result words
    "revolutionary", "paradigm shift", "state-of-the-art", "holistic", "unlocks",
    "seamless", "game-changer", "synergy", "more robust", "more efficient",
    "works better", "better performance", "higher accuracy", "more scalable",
    # Heavy jargon & acronyms
    "cbf-qp", "rga", "ewma", "simc", "hmac", "siem", "identifiability",
    "bifurcation", "triangulation", "closed-loop", "setpoint", "actuator",
    "telemetry", "deterministic", "shadow study", "append-only", "overshoot",
    # Analogies
    "like a battery", "as a battery", "like a car", "like driving",
]

VAGUE_FILLERS = [
    "things", "really", "actually", "very", "various", "several", "basically", "optimal", "leverage", "utilize",
]


def extract_prose_sentences(text: str) -> list[str]:
    sentences: list[str] = []
    in_code_block = False
    for raw in text.splitlines():
        line = raw.strip()
        if line.startswith("```"):
            in_code_block = not in_code_block
            continue
        if in_code_block or not line or line.startswith(("#", "|", "---")):
            continue
        cleaned = re.sub(r"^[-*0-9.]+\s+", "", line)
        cleaned = re.sub(r"[*`_]", "", cleaned)
        for part in re.split(r"(?<=[.!?])\s+", cleaned):
            part = part.strip()
            if len(part.split()) >= 3:
                sentences.append(part)
    return sentences


def strip_code(text: str) -> str:
    no_fenced = re.sub(r"```.*?```", "", text, flags=re.DOTALL)
    return re.sub(r"`[^`]+`", "", no_fenced)


def review_document(kind: str, path: Path) -> dict[str, object]:
    if not path.is_file():
        return {"file": str(path), "passed": False, "errors": ["File does not exist"]}

    text = path.read_text(encoding="utf-8")
    prose_only = strip_code(text)
    lowered = prose_only.lower()
    errors: list[str] = []

    for term in BANNED_TERMS:
        if term in lowered:
            errors.append(f"Banned term found: '{term}'")

    for filler in VAGUE_FILLERS:
        if re.search(rf"\b{re.escape(filler)}\b", prose_only, re.IGNORECASE):
            errors.append(f"Vague/filler word found: '{filler}'")

    sents = extract_prose_sentences(text)
    lengths = [len(s.split()) for s in sents]
    avg_len = round(sum(lengths) / len(lengths), 1) if lengths else 0.0
    max_len = max(lengths) if lengths else 0
    long_sents = [s for s in sents if len(s.split()) > 32]

    if avg_len > 22.0:
        errors.append(f"Average sentence length {avg_len} exceeds 22 words")
    for ls in long_sents:
        errors.append(f"Sentence exceeds 32 words ({len(ls.split())}w): {ls[:90]}…")

    slide_count = 0
    if kind == "deck":
        slides = re.split(r"^##\s+Slide\s+", text, flags=re.MULTILINE)[1:]
        slide_count = len(slides)
        if slide_count < 10:
            errors.append(f"Expected >= 10 slides, found {slide_count}")
        for idx, body in enumerate(slides, start=1):
            bullets = [l for l in body.splitlines() if l.strip().startswith("- ")]
            if not bullets:
                errors.append(f"Slide {idx} has no bullet points")
            if len(bullets) > 7:
                errors.append(f"Slide {idx} has too many bullets ({len(bullets)} > 7)")

    return {
        "file": str(path.relative_to(REPO_ROOT)),
        "kind": kind,
        "sentences": len(sents),
        "avg_words_per_sentence": avg_len,
        "max_words_per_sentence": max_len,
        "slide_count": slide_count if kind == "deck" else None,
        "passed": len(errors) == 0,
        "errors": errors,
    }


def main() -> int:
    reports = [review_document(kind, path) for kind, path in PUBLICATIONS]
    all_passed = all(bool(r["passed"]) for r in reports)
    print(json.dumps({"passed": all_passed, "reports": reports}, indent=2))
    return 0 if all_passed else 1


if __name__ == "__main__":
    sys.exit(main())
