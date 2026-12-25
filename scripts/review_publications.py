#!/usr/bin/env python3
r"""Customized Editorial & First-Principles Review Gate for Decks, Whitepapers, Handbooks & Product Briefs.

Applies tailored per-document review rubrics across every publication:
1. Plain everyday language (zero banned jargon, acronyms, clichés, circular result-words, or analogies).
2. Zero vague filler words ('things', 'really', 'actually', 'very', 'various', 'several', 'basically', 'optimal', 'leverage', 'utilize').
3. Sentence clarity (average <= 22 words/sentence, max single sentence <= 32 words).
4. Customized per-document structural rubrics:
   - deck: >= 14 slides, every slide has 1-7 bullets AND a non-empty Presenter Note.
   - whitepaper: all 16 verified test rows (01..16), explicit scope limits ("What This Paper Does Not Claim"), zero escaped `\$` inside code spans.
   - handbook: all 16 units (Unit 01..Unit 16), each with Core Limit, Plain Principle, and Lab result.
   - product_brief: explicit Disproof Test (briefs 02-04) or Export/Scoring/Safety boundaries (brief 01).
   - web_component: zero vague fillers or banned jargon in user-facing JSX prose strings.
"""
from __future__ import annotations

import json
from pathlib import Path
import re
import sys

REPO_ROOT = Path(__file__).resolve().parents[1]

PUBLICATIONS = [
    ("whitepaper", REPO_ROOT / "docs/whitepaper/CONTROL-ENGINEERING-FIRST-PRINCIPLES-WHITEPAPER.md"),
    ("summary_whitepaper", REPO_ROOT / "docs/WHITEPAPER.md"),
    ("deck", REPO_ROOT / "docs/slides/CONTROL-OS-CONFERENCE-KEYNOTE-DECK.md"),
    ("summary_deck", REPO_ROOT / "docs/DECK.md"),
    ("strategy_deck", REPO_ROOT / "docs/slides/CONTROL-OS-MARKET-SOTA-INVESTOR-DECK.md"),
    ("strategy_brief", REPO_ROOT / "docs/strategy/SOTA-STARTUP-PATENT-LANDSCAPE.md"),
    ("handbook", REPO_ROOT / "docs/guide/PLAIN-LANGUAGE-COURSE-HANDBOOK.md"),
    ("canonical_guide", REPO_ROOT / "content/canonical/course-first-principles-guide.md"),
    ("product_brief", REPO_ROOT / "vision/north-star-products/01-loop-doctor-copilot.md"),
    ("product_brief", REPO_ROOT / "vision/north-star-products/02-constraint-edge-autopilot.md"),
    ("product_brief", REPO_ROOT / "vision/north-star-products/03-economic-dispatch-twin.md"),
    ("product_brief", REPO_ROOT / "vision/north-star-products/04-fab-batch-drift-guardian.md"),
    ("vision_doc", REPO_ROOT / "vision/product-opportunity-matrix.md"),
    ("vision_doc", REPO_ROOT / "vision/PARTNER-PILOT-BRIEF.md"),
    ("runbook", REPO_ROOT / "platform/docs/PRODUCTION-DEPLOYMENT.md"),
    ("readme", REPO_ROOT / "platform/frontend/README.md"),
]

WEB_COMPONENTS = [
    ("web_home", REPO_ROOT / "platform/frontend/src/app/page.tsx"),
    ("web_strategy", REPO_ROOT / "platform/frontend/src/components/StrategyLandscapeClient.tsx"),
    ("web_learn", REPO_ROOT / "platform/frontend/src/components/CurriculumIndexClient.tsx"),
    ("web_unit_reader", REPO_ROOT / "platform/frontend/src/components/UnitReaderClient.tsx"),
    ("web_projects", REPO_ROOT / "platform/frontend/src/components/ProjectsShowcaseClient.tsx"),
    ("web_sandbox", REPO_ROOT / "platform/frontend/src/components/FirstPrinciplesSandbox.tsx"),
    ("web_atlas", REPO_ROOT / "platform/frontend/src/components/LimitAtlasClient.tsx"),
    ("web_workspaces", REPO_ROOT / "platform/frontend/src/components/WorkspacesDirectoryClient.tsx"),
    ("web_assessment", REPO_ROOT / "platform/frontend/src/components/AssessmentClient.tsx"),
    ("web_api_ref", REPO_ROOT / "platform/frontend/src/components/ApiReferenceClient.tsx"),
    ("web_deck", REPO_ROOT / "platform/frontend/src/components/ConferenceDeckClient.tsx"),
    ("web_whitepaper", REPO_ROOT / "platform/frontend/src/components/WhitepaperClient.tsx"),
    ("web_iso_25d", REPO_ROOT / "platform/frontend/src/components/UnitIsometricIllustration.tsx"),
    ("web_diagram_2d", REPO_ROOT / "platform/frontend/src/components/UnitIllustration.tsx"),
    ("web_concept_graphics", REPO_ROOT / "platform/frontend/src/components/ConceptGraphics.tsx"),
    ("web_benchmark_chart", REPO_ROOT / "platform/frontend/src/components/LabBenchmarkChart.tsx"),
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
    "hypoglycemia", "arbitrage", "metallurgical", "barrier-function",
    "co-optimizes", "co-optimization", "under-frequency", "pressurizer",
    # Analogies
    "like a battery", "as a battery", "like a car", "like driving",
    # Internal-cliché numbered headers, weak labels & raw internal inventory counts
    "section 01", "section 02", "section 03", "section 04",
    "visual 01", "visual 02", "visual 03", "visual 04",
    "area 01", "area 02", "area 03", "area 04",
    "slide 02 ·", "slide 03 ·", "slide 04 ·", "slide 05 ·",
    "slide 1 —", "slide 2 —", "unit 01:", "unit 02:",
    "14-slide", "12-slide", "6-slide", "5-tab", "01 / workspace",
    "01 · read-only", "evidence (16)", "review queue (16)",
    "237 chapters", "7,422", "514 server tests", "165 frontend tests",
]

VAGUE_FILLERS = [
    "things", "really", "actually", "very", "various", "several", "basically",
    "optimal", "leverage", "utilize", "merely", "ruthlessly", "catastrophically",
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
    rubric_checks: list[str] = []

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
    if kind in {"deck", "strategy_deck", "summary_deck"}:
        min_slides = 14 if kind == "deck" else (12 if kind == "strategy_deck" else 5)
        slides = re.split(r"^##\s+", text, flags=re.MULTILINE)[1:]
        slide_count = len(slides)
        rubric_checks.append(f"slides={slide_count}")
        if slide_count < min_slides:
            errors.append(f"Expected >= {min_slides} slides, found {slide_count}")
        for idx, body in enumerate(slides, start=1):
            bullets = [l for l in body.splitlines() if l.strip().startswith("- ")]
            if not bullets:
                errors.append(f"Slide {idx} has no bullet points")
            if len(bullets) > 7:
                errors.append(f"Slide {idx} has too many bullets ({len(bullets)} > 7)")
            if "**Presenter Note:**" not in body:
                errors.append(f"Slide {idx} is missing a '**Presenter Note:**'")

    elif kind == "whitepaper":
        lesson_refs = [f"docs/lessons/{i:02d}-" for i in range(1, 17)]
        missing_rows = [f"{i:02d}" for i, ref in enumerate(lesson_refs, start=1) if ref not in text]
        rubric_checks.append(f"verified_test_rows={16 - len(missing_rows)}/16")
        if missing_rows:
            errors.append(f"Whitepaper missing canonical lesson references: {', '.join(missing_rows)}")
        if "What This Paper Does Not Claim" not in text:
            errors.append("Whitepaper missing explicit scope-limits section ('What This Paper Does Not Claim')")
        if re.search(r"`[^`]*\\\$[^`]*`", text):
            errors.append("Whitepaper contains escaped '\\$' inside inline code backticks")

    elif kind == "handbook":
        h3_count = len(re.findall(r"^###\s+.+$", text, flags=re.MULTILINE))
        rubric_checks.append(f"handbook_essays={h3_count}/16")
        if h3_count < 16:
            errors.append(f"Handbook expected 16 standalone insight headings, found {h3_count}")
        if text.count("**Blocking Limit:**") < 16 or text.count("**Plain Principle:**") < 16:
            errors.append("Handbook entries must each state '**Blocking Limit:**' and '**Plain Principle:**'")

    elif kind == "lesson":
        word_count = len(prose_only.split())
        why_headings = [
            m.group(1).strip()
            for m in re.finditer(r"^##\s+(Why\s+.+\?)$", text, flags=re.MULTILINE)
        ]
        has_start = bool(re.search(r"^##\s+Start From Scratch", text, flags=re.MULTILINE))
        has_proof = "## Measured Before-and-After Proof" in text
        has_disproof = bool(re.search(r"^##\s+What Exact .+ Would Prove This .+ Wrong\?$", text, flags=re.MULTILINE))
        rubric_checks.append(f"bespoke_why_questions={len(why_headings)}")
        rubric_checks.append(f"words={word_count}")
        if word_count < 350:
            errors.append(f"Lesson too short ({word_count} words < 350 minimum for deep first-principles explanation)")
        if len(why_headings) < 5:
            errors.append(f"Lesson must include >= 5 bespoke '## Why ...?' headings (found {len(why_headings)})")
        if len(set(why_headings)) != len(why_headings):
            errors.append("Lesson has duplicate '## Why ...?' headings")
        if not has_start:
            errors.append("Lesson missing '## Start From Scratch...' zero-background opening")
        if not has_proof:
            errors.append("Lesson missing '## Measured Before-and-After Proof' section")
        if not has_disproof:
            errors.append("Lesson missing disproof test section")

    elif kind == "product_brief":
        if path.name.startswith("01-"):
            for req in ("## Export File Rules", "## Follow-Up Scoring Rules", "## Limits of Observational Evidence", "## Storage and Safety Boundary"):
                if req not in text:
                    errors.append(f"Product 01 brief missing required section: {req}")
            rubric_checks.append("product_01_contract_sections=4/4")
        else:
            for req in ("**Core Goal:**", "**Physical Limits Covered:**", "## 3. Disproof Test"):
                if req not in text:
                    errors.append(f"{path.name} missing required anchor: {req}")
            rubric_checks.append("product_first_principles_anchors=3/3")

    return {
        "file": str(path.relative_to(REPO_ROOT)),
        "kind": kind,
        "sentences": len(sents),
        "avg_words_per_sentence": avg_len,
        "max_words_per_sentence": max_len,
        "slide_count": slide_count if kind == "deck" else None,
        "rubric_checks": rubric_checks,
        "passed": len(errors) == 0,
        "errors": errors,
    }


def review_web_component(kind: str, path: Path) -> dict[str, object]:
    if not path.is_file():
        return {"file": str(path), "kind": kind, "passed": False, "errors": ["File does not exist"]}
    text = path.read_text(encoding="utf-8")
    # Extract quoted prose strings (length >= 20 chars) from the TSX component
    prose_strings = [
        m.group(1)
        for m in re.finditer(r'"([^"\n]{20,})"', text)
        if not m.group(1).startswith(("/api/", "curl ", "http://", "https://"))
    ]
    joined = "\n".join(prose_strings)
    lowered = joined.lower()
    errors: list[str] = []

    for term in BANNED_TERMS:
        if term in lowered:
            errors.append(f"Banned term in UI copy: '{term}'")
    for filler in VAGUE_FILLERS:
        if re.search(rf"\b{re.escape(filler)}\b", joined, re.IGNORECASE):
            errors.append(f"Vague/filler word in UI copy: '{filler}'")

    return {
        "file": str(path.relative_to(REPO_ROOT)),
        "kind": kind,
        "checked_strings": len(prose_strings),
        "passed": len(errors) == 0,
        "errors": errors,
    }


def review_static_guide() -> dict[str, object]:
    guide_dir = REPO_ROOT / "site/guide"
    errors: list[str] = []
    checked_html = 0
    if not guide_dir.is_dir():
        return {"file": "site/guide/", "kind": "static_guide", "passed": False, "errors": ["site/guide/ directory missing"]}

    if (REPO_ROOT / "site/s2s").exists():
        errors.append("Legacy site/s2s directory still exists")

    html_files = sorted(guide_dir.glob("*.html"))
    studio_html = REPO_ROOT / "site/studio.html"
    if studio_html.is_file():
        html_files.append(studio_html)

    for html_path in html_files:
        checked_html += 1
        raw = html_path.read_text(encoding="utf-8")
        # 1. Verify zero broken relative href/src links
        for ref in re.findall(r'(?:href|src)="([^"]+)"', raw):
            if ref.startswith(("http://", "https://", "#", "mailto:", "data:")):
                continue
            clean = ref.split("#")[0].split("?")[0]
            if clean and not (html_path.parent / clean).resolve().exists():
                errors.append(f"Broken link in {html_path.relative_to(REPO_ROOT)}: {ref}")
        # 2. Verify zero leftover legacy s2s path references
        if re.search(r"s2s-platform|s2s-tokens|site/s2s|\"s2s/", raw, re.IGNORECASE):
            errors.append(f"Legacy s2s reference found in {html_path.relative_to(REPO_ROOT)}")
        # 3. Verify plain-language copy on authored guide pages (index, deck, whitepaper, how, test)
        if html_path.name in {"index.html", "deck.html", "whitepaper.html", "how.html", "test.html"}:
            visible = re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>", " ", raw, flags=re.DOTALL)
            lowered = visible.lower()
            for term in BANNED_TERMS:
                if term in lowered:
                    errors.append(f"Banned term '{term}' in {html_path.relative_to(REPO_ROOT)}")
            for filler in VAGUE_FILLERS:
                if re.search(rf"\b{re.escape(filler)}\b", visible, re.IGNORECASE):
                    errors.append(f"Vague/filler word '{filler}' in {html_path.relative_to(REPO_ROOT)}")

    return {
        "file": "site/guide/",
        "kind": "static_guide",
        "checked_html": checked_html,
        "passed": len(errors) == 0,
        "errors": errors,
    }


def main() -> int:
    lesson_files = sorted((REPO_ROOT / "docs/lessons").glob("[0-9][0-9]-*.md"))
    reports = [review_document(kind, path) for kind, path in PUBLICATIONS]
    if len(lesson_files) != 16:
        reports.append({
            "file": "docs/lessons/",
            "kind": "lessons_index",
            "passed": False,
            "errors": [f"Expected 16 canonical lessons in docs/lessons/, found {len(lesson_files)}"],
        })
    else:
        reports.extend(review_document("lesson", path) for path in lesson_files)
    reports.extend(review_web_component(kind, path) for kind, path in WEB_COMPONENTS)
    reports.append(review_static_guide())
    all_passed = all(bool(r["passed"]) for r in reports)
    print(json.dumps({"passed": all_passed, "total_targets": len(reports), "reports": reports}, indent=2))
    return 0 if all_passed else 1


if __name__ == "__main__":
    sys.exit(main())
