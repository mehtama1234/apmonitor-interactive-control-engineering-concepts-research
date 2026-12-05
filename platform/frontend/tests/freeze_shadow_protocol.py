"""Preflight and hash a site-completed shadow-review protocol.

This checks that the published preregistration template has been completed and
its checklist marked. It does not authenticate approvals or establish site
participation. The output is a local integrity record, not an approval.
"""
import argparse
import datetime as dt
import hashlib
import json
from pathlib import Path
import re
import sys

from shadow_analysis_manifest import analysis_identity


PLACEHOLDER = re.compile(r"\[(?![ xX]\])[^\]\n]+\](?!\()")
CHECKBOX = re.compile(r"^- \[([ xX])\]", re.MULTILINE)


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def preflight(protocol_path, template_path, analysis_path):
    protocol_path = Path(protocol_path).resolve()
    template_path = Path(template_path).resolve()
    analysis_path = Path(analysis_path).resolve()
    text = protocol_path.read_text(encoding="utf-8")
    template = template_path.read_text(encoding="utf-8")
    problems = []

    placeholders = PLACEHOLDER.findall(text)
    if placeholders:
        problems.append({"check": "template_placeholders", "remaining": placeholders})
    required_checks = CHECKBOX.findall(template)
    completed_checks = CHECKBOX.findall(text)
    if not required_checks:
        problems.append({"check": "template_checklist", "reason": "no checklist found in template"})
    elif len(completed_checks) != len(required_checks):
        problems.append({"check": "template_checklist", "required": len(required_checks),
                         "found": len(completed_checks)})
    elif any(value.lower() != "x" for value in completed_checks):
        problems.append({"check": "template_checklist", "reason": "all completion checks must be marked"})

    required_sections = [
        "Study identity and authority", "Question and predeclared measures",
        "Eligibility and assignment", "Measures and adjudication",
        "Actions, safety, and follow-up", "Data governance and release",
        "Approval and freeze record", "Completion checks",
    ]
    missing_sections = [heading for heading in required_sections if f"## {heading}" not in text]
    if missing_sections:
        problems.append({"check": "required_sections", "missing": missing_sections})

    template_fields = [line[2:].split(":", 1)[0] for line in template.splitlines()
                       if line.startswith("- ") and not line.startswith("- [") and
                       ":" in line and "[" in line.split(":", 1)[1]]
    missing_fields = [label for label in template_fields if f"- {label}:" not in text]
    if missing_fields:
        problems.append({"check": "required_fields", "missing": missing_fields})

    return {
        "status": "ready_for_human_review" if not problems else "incomplete",
        "protocol": {"path": str(protocol_path), "sha256": sha256(protocol_path)},
        "template": {"path": str(template_path), "sha256": sha256(template_path)},
        "analysis": {"path": str(analysis_path), **analysis_identity()},
        "frozen_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "checks": {"template_placeholders_remaining": len(placeholders),
                   "checklist_items": len(required_checks),
                   "checklist_completed": len(completed_checks) == len(required_checks) and
                       all(value.lower() == "x" for value in completed_checks),
                   "required_fields": len(template_fields),
                   "required_fields_present": not missing_fields,
                   "approval_authenticated": False},
        "problems": problems,
        "limits": [
            "Readiness means only that the local template completeness checks passed.",
            "This tool cannot authenticate site approval, data rights, study execution, usefulness, safety, or field efficacy.",
            "Any protocol or analysis change invalidates the corresponding recorded hash and requires a new freeze record.",
        ],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("protocol", help="Site-completed copy of the preregistration template")
    parser.add_argument("--output", help="Write the integrity record to this JSON file (default: stdout)")
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    try:
        result = preflight(args.protocol, root / "benchmarks" / "shadow-review-preregistration-template.md",
                           root / "score_shadow_reviews.py")
        rendered = json.dumps(result, indent=2) + "\n"
        if args.output:
            Path(args.output).write_text(rendered, encoding="utf-8")
        else:
            sys.stdout.write(rendered)
        return 0 if result["status"] == "ready_for_human_review" else 2
    except (OSError, UnicodeError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    raise SystemExit(main())
