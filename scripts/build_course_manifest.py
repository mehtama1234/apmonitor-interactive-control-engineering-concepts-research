#!/usr/bin/env python3
"""Generate platform/frontend/src/data/course-manifest.json from repo sources
so isolated Docker builds (which only mount platform/frontend/) include all
16 MML units, deep surveys, and lab verification results.
"""

import json
import re
from pathlib import Path


def workspace_for_limit(limit: str, slug: str) -> str:
    if any(k in slug for k in ("override", "safety", "runaway", "fusion", "biological")):
        return "safety"
    if any(k in slug for k in ("economic", "grid", "mpc")):
        return "economics"
    if any(k in slug for k in ("drift", "nonlinear", "semiconductor", "mining")):
        return "drift"
    if any(k in slug for k in ("pid", "feedforward", "multivariable", "dead-time", "process-dynamics")):
        return "loop-doctor"
    if limit == "boundary_constraint":
        return "safety"
    if limit == "incentive_or_proxy_gap":
        return "economics"
    return "research"


def parse_survey_markdown(markdown: str) -> list[dict]:
    sections: list[dict] = []
    heading = "Overview"
    buf: list[str] = []

    def flush() -> None:
        nonlocal buf
        paragraphs = [
            re.sub(r"\s+", " ", p).strip()
            for p in "\n".join(buf).split("\n\n")
        ]
        paragraphs = [p for p in paragraphs if p and not p.startswith("---") and not p.startswith("```")]
        if paragraphs:
            sections.append({"heading": heading, "body": paragraphs[:8]})
        buf = []

    for line in markdown.splitlines():
        m = re.match(r"^#{1,3}\s+(.+)", line)
        if m:
            flush()
            heading = m.group(1).strip()
        else:
            buf.append(line)
    flush()
    return sections[:10]


def parse_three_lens(markdown: str) -> dict[str, str]:
    def grab(pattern: str) -> str:
        m = re.search(pattern, markdown, re.MULTILINE)
        return re.sub(r"\s+", " ", m.group(1)).strip() if m else ""

    return {
        "academia": grab(r"^-\s+\*\*Academia[^*]*:\*\*\s*(.+)$"),
        "industrialLab": grab(r"^-\s+\*\*Industrial Lab[^*]*:\*\*\s*(.+)$"),
        "industry": grab(r"^-\s+\*\*Industry[^*]*:\*\*\s*(.+)$"),
        "gapDiagnosis": grab(r"^-\s+\*\*Gap Diagnosis[^*]*:\*\*\s*(.+)$"),
    }


def extract_subtopics(markdown: str, precise_terms: list[dict]) -> list[str]:
    numbered = [m.strip().rstrip(":") for m in re.findall(r"^\d+\.\s+\*\*([^*:]+?):?\*\*", markdown, re.MULTILINE)]
    if numbered:
        return numbered[:6]
    bullets = [
        m.strip().rstrip(":")
        for m in re.findall(r"^-\s+\*\*([^*:]+?):?\*\*", markdown, re.MULTILINE)
        if not any(
            m.lower().startswith(p)
            for p in ("slug", "wave", "fundamental", "primary", "pinned", "academia", "industrial lab", "industry", "gap diagnosis")
        )
    ]
    if bullets:
        return bullets[:6]
    return [str(t.get("term", "")) for t in precise_terms if t.get("term")][:6]


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    sd = json.loads((root / "signal-desk.json").read_text(encoding="utf-8"))
    lab_data = json.loads((root / "data/exports/lab-verification-results.json").read_text(encoding="utf-8"))
    labs = lab_data.get("labs", [])
    lab_by_slug = {}
    for idx, item in enumerate(labs, start=1):
        slug = re.sub(r"^lab\d+_", "", item["lab_id"]).replace("_", "-")
        lab_by_slug[slug] = (item, idx)

    units = []
    for idx, mml_file in enumerate(sorted((root / "mml").glob("*.json")), start=1):
        slug = mml_file.stem
        raw = json.loads(mml_file.read_text(encoding="utf-8"))
        lab_entry = lab_by_slug.get(slug)
        survey_path = root / "research/deep-surveys" / f"{slug}.md"
        survey_md = survey_path.read_text(encoding="utf-8") if survey_path.exists() else ""
        wl = raw.get("why_ladder", {})
        limit = str(wl.get("fundamental_limit", "boundary_constraint"))
        ev = raw.get("evidence", {})
        rev = raw.get("revision_data", {})
        fs_block = raw.get("familiar_situation", {})
        tr = raw.get("transfer", {})
        rb = raw.get("rubric", {})
        order = lab_entry[1] if lab_entry else idx
        precise_terms = list(raw.get("precise_terms", []))

        units.append({
            "slug": slug,
            "order": order,
            "domainTrack": "core-foundations" if order <= 8 else "industrial-frontiers",
            "id": str(raw.get("id", f"course_concept:{slug}")),
            "title": str(raw.get("title", slug)),
            "question": str(raw.get("question_and_purpose", raw.get("title", ""))),
            "everydayWords": list(raw.get("everyday_words", [])),
            "layer1PlainAnswer": str(raw.get("layer_1_plain_answer", "")),
            "whyLadder": {
                "what_changed": str(wl.get("what_changed", "")),
                "why_it_helps": str(wl.get("why_it_helps", "")),
                "why_that_matters": str(wl.get("why_that_matters", "")),
                "fundamental_limit": limit,
                "simple_picture": str(wl.get("simple_picture", "")),
                "disproof_test": str(wl.get("disproof_test", "")),
            },
            "familiarSituation": {
                "example": str(fs_block.get("example", "")),
                "what_analogy_does_not_preserve": str(fs_block.get("what_analogy_does_not_preserve", "")),
            },
            "concepts": list(raw.get("concepts", [])),
            "relationships": list(raw.get("relationships", [])),
            "mechanism": list(raw.get("mechanism", [])),
            "boundary": str(raw.get("boundary", "")),
            "preciseTerms": precise_terms,
            "subtopics": extract_subtopics(survey_md, precise_terms),
            "threeLens": parse_three_lens(survey_md),
            "evidence": {
                "source": str(ev.get("source", f"research/deep-surveys/{slug}.md")),
                "inspection_scope": str(ev.get("inspection_scope", "selected_sections_read")),
                "what_proof_does_not_establish": str(ev.get("what_proof_does_not_establish", "")),
                "source_sha256": str(ev.get("source_sha256", "")),
            },
            "challenge": str(raw.get("challenge", "")),
            "transfer": {
                "scenario": str(tr.get("scenario", "")),
                "question": str(tr.get("question", "")),
            },
            "rubric": {
                "strong": str(rb.get("strong", "")),
                "partial": str(rb.get("partial", "")),
                "misconception": str(rb.get("misconception", "")),
            },
            "reviewStatus": str(rev.get("review_status", "draft_awaiting_meaning_review")),
            "claimsAllowed": bool(rev.get("claims_allowed", False)),
            "lab": lab_entry[0] if lab_entry else None,
            "studioWorkspace": workspace_for_limit(limit, slug),
            "surveySections": parse_survey_markdown(survey_md),
        })

    units.sort(key=lambda u: u["order"])
    limits = list(dict.fromkeys(u["whyLadder"]["fundamental_limit"] for u in units))
    manifest = {
        "domainId": sd.get("domain_id", "apmonitor-interactive-control-engineering-concepts-research"),
        "sourceType": sd.get("source_type", "course"),
        "generatedAt": lab_data.get("generated_at", ""),
        "unitCount": len(units),
        "labCount": len(labs),
        "limits": limits,
        "units": units,
    }
    out = root / "platform/frontend/src/data/course-manifest.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {out} ({len(units)} units, {len(labs)} labs)")


if __name__ == "__main__":
    main()
