"""Validate and summarize arm-specific timed shadow reviews and enrollment."""
import argparse
import csv
import datetime as dt
import hashlib
import json
from pathlib import Path
import re
import statistics
import subprocess
import sys

from shadow_analysis_manifest import verify_analysis_identity

FIELDS = ["case", "reviewer", "reviewer_shift", "arm", "started_at", "submitted_at", "elapsed_seconds", "active_seconds",
          "judgment", "evidence_ref", "exposure_basis_sha256", "adjudicator"]
ENROLLMENT_FIELDS = ["case", "unit", "event_shift", "screened_at", "enrolled_at", "eligibility", "enrollment_status", "withdrawal_reason", "withdrawn_at",
                     "withdrawal_data_use",
                     "dispute_status", "dispute_ref", "followup_status", "adverse_event_status",
                     "adverse_review_status"]
SOURCE_MAP_FIELDS = ["case", "source_id", "path"]
JUDGMENTS = {"useful", "unnecessary", "unsupported", "misdirected", "appropriate abstention", "unresolved"}
ELIGIBILITY = {"eligible", "ineligible", "uncertain"}
ENROLLMENT_STATUS = {"not_enrolled", "enrolled", "completed", "withdrawn", "abandoned"}
WITHDRAWAL_DATA_USE = {"not_applicable", "exclude", "include_per_protocol"}
FOLLOWUP_STATUS = {"pending", "comparable", "non-comparable", "missing", "not_applicable"}
ADVERSE_STATUS = {"none", "reported", "unknown"}
ADVERSE_REVIEW = {"pending", "no_issue", "misdirection", "other"}
DISPUTE_STATUS = {"none", "reviewer_disagreement", "adjudicator_disagreement", "other", "unknown"}
ARMS = {"unaided", "assisted"}
ARM_ORDER = ("unaided", "assisted")
DEFENSIBLE = {"useful", "appropriate abstention"}


def parse_time(value, label):
    try:
        parsed = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError(f"{label} must be an ISO-8601 timestamp") from exc
    if parsed.tzinfo is None:
        raise ValueError(f"{label} must include a timezone")
    return parsed


def file_sha256(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def shadow_exposure_basis_sha256(review, version="v2"):
    """Recompute the versioned browser exposure basis vector for a Plant Case review."""
    if version not in {"v1", "v2"}:
        raise ValueError(f"Unsupported exposure-basis version: {version}")
    baseline = review.get("baseline", {})
    window = baseline.get("window", {})
    mapping = baseline.get("mapping", {}) or {}
    advice = review.get("advice", {})
    shadow = review.get("shadow", {})
    independent = shadow.get("independent", {})
    def value(item):
        if item is None:
            return ""
        if item is True:
            return "true"
        if item is False:
            return "false"
        return str(item)
    request_mapping = mapping.get("op") if version == "v1" else mapping.get("request")
    vector = [f"control-os.shadow-exposure-basis.{version}", value(review.get("id")),
              value(baseline.get("sha256")).lower(), value(window.get("loop")),
              value(window.get("start")), value(window.get("end")), value(window.get("sampleOrder")),
              value(baseline.get("firstSample")), value(baseline.get("lastSample")), value(baseline.get("unit")),
              value(mapping.get("pv")), value(mapping.get("sp")), value(request_mapping),
              value(advice.get("action")), value(advice.get("firstCheckDetail")), value(advice.get("disposition"))]
    for hypothesis in advice.get("hypotheses", []):
        vector.extend([value(hypothesis.get("name")), value(hypothesis.get("evidence")), value(hypothesis.get("test"))])
    vector.extend([value(shadow.get("frozenAt")), value(independent.get("reviewer")),
                   value(independent.get("reviewerShift")), value(independent.get("firstCheck")),
                   value(independent.get("startedAt")), value(independent.get("recordedAt")),
                   value(independent.get("elapsedSeconds")), value(independent.get("activeSeconds"))])
    encoded = json.dumps(vector, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def shadow_exposure_basis_version(review, recorded_sha256):
    """Return the matching basis contract, preferring request-bound v2."""
    if not isinstance(recorded_sha256, str):
        return None
    recorded = recorded_sha256.lower()
    if recorded == shadow_exposure_basis_sha256(review, "v2"):
        return "v2_request_bound"
    if recorded == shadow_exposure_basis_sha256(review, "v1"):
        return "legacy_v1_unbound_request"
    return None


def exposure_matches_case_review(row, independent):
    """Bind each scored exposure row to the timed review captured in its case bundle."""
    try:
        return (
            row.get("arm") == "unaided" and
            row.get("reviewer") == str(independent.get("reviewer", "")) and
            row.get("reviewer_shift") == str(independent.get("reviewerShift", "")) and
            parse_time(row.get("started_at", ""), "started_at") ==
            parse_time(str(independent.get("startedAt", "")), "startedAt") and
            parse_time(row.get("submitted_at", ""), "submitted_at") ==
            parse_time(str(independent.get("recordedAt", "")), "recordedAt") and
            int(row.get("elapsed_seconds", "")) == independent.get("elapsedSeconds") and
            int(row.get("active_seconds", "")) == independent.get("activeSeconds")
        )
    except (AttributeError, TypeError, ValueError):
        return False


def canonical_json(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode("utf-8")


def read_paired_sessions(directory):
    if not directory:
        return {}
    root = Path(directory)
    if not root.is_dir():
        raise ValueError("--study-cases must name an existing directory")
    sessions = {}
    for path in sorted(root.glob("*.json")):
        envelope = json.loads(path.read_text(encoding="utf-8"))
        body = {key: value for key, value in envelope.items() if key != "envelopeSha256"}
        if envelope.get("schema") != "control-os.shadow-review-study-case.v2" or hashlib.sha256(canonical_json(body)).hexdigest() != str(envelope.get("envelopeSha256", "")).lower():
            raise ValueError(f"Paired study envelope failed integrity validation: {path.name}")
        capsules = envelope.get("assignmentCapsules", [])
        if not isinstance(capsules, list) or not 1 <= len(capsules) <= 2 or not isinstance(envelope.get("sessions"), list):
            raise ValueError(f"Paired study envelope capsules or sessions are invalid: {path.name}")
        assignments = []
        for capsule in capsules:
            if not isinstance(capsule, dict) or not isinstance(capsule.get("assignment"), dict):
                raise ValueError(f"Paired study assignment capsule is invalid: {path.name}")
            assignment = capsule["assignment"]
            if sorted(assignment) != ["arm", "assignmentRef", "commitmentNonce", "reviewerCode"] or \
                    not re.fullmatch(r"[a-f\d]{32}", str(assignment.get("commitmentNonce", "")), re.IGNORECASE) or not re.fullmatch(r"[a-f\d]{64}", str(capsule.get("siblingLeafSha256", "")), re.IGNORECASE):
                raise ValueError(f"Paired study commitment salt or sibling leaf is invalid: {path.name}")
            leaf = hashlib.sha256(canonical_json({"contract": "control-os.shadow-review-assignment-leaf.v1", "assignment": assignment})).hexdigest()
            root_hash = hashlib.sha256(canonical_json({"contract": "control-os.shadow-review-assignment-roster-root.v1",
                "rosterId": capsule.get("rosterId"), "caseId": envelope.get("caseId"),
                "blindedBundleSha256": str(envelope.get("blindedBundleSha256", "")).lower(),
                "assignmentLeafSha256s": sorted([leaf, str(capsule.get("siblingLeafSha256", "")).lower()])})).hexdigest()
            if capsule.get("schema") != "control-os.shadow-review-assignment-capsule.v1" or \
                    capsule.get("caseId") != envelope.get("caseId") or \
                    str(capsule.get("blindedBundleSha256", "")).lower() != str(envelope.get("blindedBundleSha256", "")).lower() or \
                    root_hash != str(envelope.get("assignmentRosterSha256", "")).lower() or \
                    capsule.get("rosterSha256") != envelope.get("assignmentRosterSha256"):
                raise ValueError(f"Paired study assignment proof failed: {path.name}")
            assignments.append(assignment)
        for session in envelope.get("sessions", []):
            assignment = next((item for item in assignments if item.get("assignmentRef") == session.get("assignmentRef")), None)
            basis = {key: value for key, value in session.items() if key != "basisSha256"}
            basis_body = {"contract": "control-os.shadow-review-session-basis.v2", "caseId": envelope["caseId"],
                          "blindedBundleSha256": envelope["blindedBundleSha256"],
                          "assignmentRosterSha256": envelope["assignmentRosterSha256"], **basis}
            if not assignment or assignment.get("arm") != session.get("arm") or assignment.get("reviewerCode") != session.get("reviewerCode") or \
                    hashlib.sha256(canonical_json(basis_body)).hexdigest() != str(session.get("basisSha256", "")).lower():
                raise ValueError(f"Paired study session failed assignment or basis validation: {path.name}")
            key = (envelope["caseId"], session.get("reviewerCode"), session.get("arm"))
            if key in sessions: raise ValueError("Paired study sessions repeat a case, reviewer, and arm")
            sessions[key] = session
    return sessions


def verify_protocol_freeze(freeze_path, protocol_path, exposure_rows, enrollment_rows=()):
    """Verify frozen identities and that screening, enrollment, and exposures follow the freeze."""
    freeze = json.loads(Path(freeze_path).read_text(encoding="utf-8"))
    if not isinstance(freeze, dict) or freeze.get("status") != "ready_for_human_review":
        raise ValueError("Protocol freeze is incomplete; prospective scoring requires a ready freeze record")
    recorded_protocol = freeze.get("protocol", {})
    recorded_analysis = freeze.get("analysis", {})
    recorded_template = freeze.get("template", {})
    if not isinstance(recorded_protocol, dict) or not isinstance(recorded_analysis, dict) or not isinstance(recorded_template, dict):
        raise ValueError("Protocol freeze is missing protocol, template or analysis identity")
    if recorded_protocol.get("sha256") != file_sha256(protocol_path):
        raise ValueError("Protocol bytes differ from the frozen protocol")
    verify_analysis_identity(recorded_analysis)
    template_path = Path(__file__).resolve().parent / "benchmarks" / "shadow-review-preregistration-template.md"
    if recorded_template.get("sha256") != file_sha256(template_path):
        raise ValueError("Current preregistration template differs from the frozen template")
    frozen_at = parse_time(str(freeze.get("frozen_at_utc", "")), "frozen_at_utc")
    screening_checked = 0
    enrollment_checked = 0
    for line, row in enumerate(enrollment_rows, 2):
        screened_at = parse_time((row.get("screened_at") or "").strip(), f"enrollment line {line} screened_at")
        if screened_at <= frozen_at:
            raise ValueError(f"Enrollment line {line} was screened before the protocol freeze")
        screening_checked += 1
        enrolled_at = (row.get("enrolled_at") or "").strip()
        if enrolled_at:
            if parse_time(enrolled_at, f"enrollment line {line} enrolled_at") <= frozen_at:
                raise ValueError(f"Enrollment line {line} was enrolled before the protocol freeze")
            enrollment_checked += 1
    for line, row in enumerate(exposure_rows, 2):
        if parse_time((row.get("started_at") or "").strip(), f"exposure line {line} started_at") < frozen_at:
            raise ValueError(f"Exposure line {line} started before the protocol freeze")
    return {
        "status": "verified",
        "protocol_sha256": recorded_protocol["sha256"],
        "scorer_sha256": recorded_analysis["sha256"],
        "analysis_component_count": len(recorded_analysis["components"]),
        "analysis_component_manifest_sha256": recorded_analysis["component_manifest_sha256"],
        "frozen_at_utc": frozen_at.isoformat(),
        "chronology_checked_screening_records": screening_checked,
        "chronology_checked_enrollment_records": enrollment_checked,
        "chronology_checked_exposures": len(exposure_rows),
        "approval_authenticated": False,
    }


def summarize_stratum(case_ids, enrollment, cases):
    rows = {case: enrollment[case] for case in case_ids}
    eligible_ids = {case for case, row in rows.items() if row["eligibility"] == "eligible"}
    enrolled_ids = {case for case in eligible_ids if rows[case]["enrollment_status"] != "not_enrolled"}
    paired_ids = {case for case in enrolled_ids if set(cases.get(case, {})) == ARMS}
    unpaired_ids = sorted(enrolled_ids - paired_ids)
    judgments = {arm: {label: 0 for label in sorted(JUDGMENTS)} for arm in ARM_ORDER}
    exposures_by_arm = {arm: 0 for arm in ARM_ORDER}
    for case in enrolled_ids:
        for arm, exposure in cases.get(case, {}).items():
            exposures_by_arm[arm] += 1
            judgments[arm][exposure["judgment"]] += 1
    defensible_differences = [
        cases[case]["unaided"]["seconds"] - cases[case]["assisted"]["seconds"]
        for case in sorted(paired_ids)
        if all(cases[case][arm]["judgment"] in DEFENSIBLE for arm in ARMS)
    ]

    def count_status(key, values, selected=None):
        selected = rows if selected is None else selected
        return {value: sum(row[key] == value for row in selected.values()) for value in sorted(values)}

    enrolled_rows = {case: rows[case] for case in enrolled_ids}
    return {
        "screened": len(rows),
        "eligibility": count_status("eligibility", ELIGIBILITY),
        "eligible_screened": len(eligible_ids),
        "enrollment_status_among_eligible": count_status("enrollment_status", ENROLLMENT_STATUS,
                                                          {case: rows[case] for case in eligible_ids}),
        "withdrawal_data_use_among_enrolled": count_status("withdrawal_data_use", WITHDRAWAL_DATA_USE,
                                                             enrolled_rows),
        "enrolled_eligible_denominator": len(enrolled_ids),
        "exposed_case_count": sum(bool(cases.get(case)) for case in enrolled_ids),
        "cases_without_exposures": sorted(case for case in enrolled_ids if not cases.get(case)),
        "adjudicated_exposures_by_arm": exposures_by_arm,
        "misdirected_exposures_by_arm": {arm: judgments[arm]["misdirected"] for arm in ARM_ORDER},
        "judgments_by_arm": judgments,
        "paired": len(paired_ids),
        "unpaired_case_ids": unpaired_ids,
        "followup_status": count_status("followup_status", FOLLOWUP_STATUS, enrolled_rows),
        "dispute_status": count_status("dispute_status", DISPUTE_STATUS, enrolled_rows),
        "adverse_event_status": count_status("adverse_event_status", ADVERSE_STATUS, enrolled_rows),
        "adverse_review_status": count_status("adverse_review_status", ADVERSE_REVIEW, enrolled_rows),
        "pairs_with_two_defensible_checks": len(defensible_differences),
        "paired_active_first_check_seconds_difference_unaided_minus_assisted": defensible_differences,
    }


def summarize_exposure_stratum(exposure_rows):
    judgments = {arm: {label: 0 for label in sorted(JUDGMENTS)} for arm in ARM_ORDER}
    exposures_by_arm = {arm: 0 for arm in ARM_ORDER}
    cases = {}
    reviewers = set()
    for row in exposure_rows:
        cases.setdefault(row["case"], set()).add(row["arm"])
        reviewers.add(row["reviewer"])
        exposures_by_arm[row["arm"]] += 1
        judgments[row["arm"]][row["judgment"]] += 1
    paired_case_ids = sorted(case for case, arms in cases.items() if arms == ARMS)
    return {
        "exposed_case_count": len(cases),
        "adjudicated_exposures_by_arm": exposures_by_arm,
        "misdirected_exposures_by_arm": {arm: judgments[arm]["misdirected"] for arm in ARM_ORDER},
        "judgments_by_arm": judgments,
        "reviewer_count": len(reviewers),
        "cases_with_both_arms_on_this_shift": paired_case_ids,
    }


def score(rows, enrollment_rows, prospective_exclusion_reasons=None):
    prospective_exclusion_reasons = prospective_exclusion_reasons or {}
    enrollment = {}
    for line, source in enumerate(enrollment_rows, 2):
        row = {key: (source.get(key) or "").strip() for key in ENROLLMENT_FIELDS}
        case = row["case"]
        if not case:
            raise ValueError(f"Enrollment line {line} needs a case ID")
        if not row["unit"] or not row["event_shift"]:
            raise ValueError(f"Enrollment line {line} needs explicit unit and event-shift values (use unknown if unavailable)")
        if case in enrollment:
            raise ValueError(f"Duplicate enrollment case ID: {case}")
        if row["eligibility"] not in ELIGIBILITY or row["enrollment_status"] not in ENROLLMENT_STATUS:
            raise ValueError(f"Enrollment line {line} has an unsupported eligibility or enrollment status")
        if row["eligibility"] != "eligible" and row["enrollment_status"] != "not_enrolled":
            raise ValueError(f"Enrollment line {line} cannot enroll a case whose eligibility is not eligible")
        if row["followup_status"] not in FOLLOWUP_STATUS:
            raise ValueError(f"Enrollment line {line} needs an explicit follow-up status")
        if row["dispute_status"] not in DISPUTE_STATUS:
            raise ValueError(f"Enrollment line {line} needs an explicit dispute status")
        if row["dispute_status"] == "none" and row["dispute_ref"]:
            raise ValueError(f"Enrollment line {line} has a dispute reference but dispute status is none")
        if row["adverse_event_status"] not in ADVERSE_STATUS or row["adverse_review_status"] not in ADVERSE_REVIEW:
            raise ValueError(f"Enrollment line {line} needs explicit adverse-event and review statuses")
        screened_at = parse_time(row["screened_at"], "screened_at")
        if row["enrollment_status"] == "not_enrolled":
            if row["enrolled_at"]:
                raise ValueError(f"Enrollment line {line} has enrolled_at but status is not_enrolled")
        else:
            if not row["enrolled_at"]:
                raise ValueError(f"Enrollment line {line} needs enrolled_at for an enrolled case")
            if parse_time(row["enrolled_at"], "enrolled_at") < screened_at:
                raise ValueError(f"Enrollment line {line} enrolled_at cannot precede screened_at")
        if row["enrollment_status"] == "withdrawn" and not row["withdrawal_reason"]:
            raise ValueError(f"Enrollment line {line} needs a withdrawal reason")
        if row["enrollment_status"] != "withdrawn" and row["withdrawal_reason"]:
            raise ValueError(f"Enrollment line {line} has a withdrawal reason but is not withdrawn")
        if row["enrollment_status"] == "withdrawn":
            if not row["withdrawn_at"]:
                raise ValueError(f"Enrollment line {line} needs withdrawn_at for a withdrawn case")
            if parse_time(row["withdrawn_at"], "withdrawn_at") < parse_time(row["enrolled_at"], "enrolled_at"):
                raise ValueError(f"Enrollment line {line} withdrawn_at cannot precede enrolled_at")
        elif row["withdrawn_at"]:
            raise ValueError(f"Enrollment line {line} has withdrawn_at but is not withdrawn")
        if row["enrollment_status"] == "withdrawn" and row["withdrawal_data_use"] not in {"exclude", "include_per_protocol"}:
            raise ValueError(f"Enrollment line {line} needs an explicit withdrawal data-use disposition")
        if row["enrollment_status"] != "withdrawn" and row["withdrawal_data_use"] != "not_applicable":
            raise ValueError(f"Enrollment line {line} has a withdrawal data-use disposition but is not withdrawn")
        enrollment[case] = row

    cases = {}
    exposures = set()
    case_arms = {}
    adjudicators = {}
    excluded_exposures = []
    submitted_by_arm = {arm: 0 for arm in ARM_ORDER}
    submitted_judgments = {arm: {label: 0 for label in sorted(JUDGMENTS)} for arm in ARM_ORDER}
    for line, source in enumerate(rows, 2):
        case, reviewer, reviewer_shift, arm, started, submitted, elapsed, seconds, judgment, evidence_ref, basis_sha, adjudicator = (
            (source.get(k) or "").strip() for k in FIELDS
        )
        if not case or not reviewer or not reviewer_shift or not evidence_ref or not adjudicator or arm not in ARMS or not re.fullmatch(r"[a-f\d]{64}", basis_sha, re.IGNORECASE):
            raise ValueError(f"Exposure line {line} needs case, reviewer, reviewer shift (use unknown if unavailable), arm, evidence reference and adjudicator")
        record = enrollment.get(case)
        if record is None:
            raise ValueError(f"Exposure line {line} refers to case {case} missing from the enrollment ledger")
        if record["eligibility"] != "eligible" or record["enrollment_status"] == "not_enrolled":
            raise ValueError(f"Exposure line {line} refers to a case not enrolled as eligible")
        if record["enrollment_status"] == "withdrawn" and record["withdrawal_data_use"] == "exclude":
            raise ValueError(f"Exposure line {line} includes withdrawn data excluded by the registered disposition")
        start, end = parse_time(started, "started_at"), parse_time(submitted, "submitted_at")
        if start < parse_time(record["enrolled_at"], "enrolled_at"):
            raise ValueError(f"Exposure line {line} started before case enrollment")
        if record["enrollment_status"] == "withdrawn" and end > parse_time(record["withdrawn_at"], "withdrawn_at"):
            raise ValueError(f"Exposure line {line} submitted after case withdrawal")
        if end <= start or not elapsed.isdecimal() or int(elapsed) <= 0 or not seconds.isdecimal() or int(seconds) <= 0:
            raise ValueError(f"Exposure line {line} needs positive elapsed and active review time")
        if abs((end - start).total_seconds() - int(elapsed)) > 2:
            raise ValueError(f"Exposure line {line} elapsed_seconds does not match the timestamps")
        if int(seconds) > int(elapsed):
            raise ValueError(f"Exposure line {line} active_seconds cannot exceed elapsed_seconds")
        if judgment not in JUDGMENTS:
            raise ValueError(f"Exposure line {line} needs an adjudicated judgment")
        submitted_by_arm[arm] += 1
        submitted_judgments[arm][judgment] += 1
        if reviewer == adjudicator:
            raise ValueError(f"Exposure line {line} adjudicator must be independent of the exposure reviewer")
        previous_adjudicator = adjudicators.setdefault(case, adjudicator)
        if previous_adjudicator != adjudicator:
            raise ValueError(f"Case {case} must use one blinded adjudicator across both arms")
        if (case, reviewer) in exposures or arm in case_arms.setdefault(case, set()):
            raise ValueError(f"Exposure line {line} repeats a reviewer/case exposure or a case/arm")
        exposures.add((case, reviewer))
        case_arms[case].add(arm)
        if case in prospective_exclusion_reasons:
            excluded_exposures.append({"case": case, "arm": arm, "judgment": judgment,
                                       "reason": prospective_exclusion_reasons[case]})
            continue
        cases.setdefault(case, {})[arm] = {"seconds": int(seconds), "judgment": judgment,
                                           "reviewer": reviewer, "reviewer_shift": reviewer_shift,
                                           "adjudicator": adjudicator}

    enrolled_ids = {case for case, row in enrollment.items()
                    if row["eligibility"] == "eligible" and row["enrollment_status"] != "not_enrolled"}
    eligible_screened_ids = {case for case, row in enrollment.items()
                             if row["eligibility"] == "eligible"}
    for case, row in enrollment.items():
        if row["enrollment_status"] == "completed" and case_arms.get(case, set()) != ARMS:
            raise ValueError(f"Completed case {case} must have both blinded arms")
    paired_ids = {case for case in enrolled_ids if set(cases.get(case, {})) == ARMS}
    unpaired_ids = sorted(enrolled_ids - paired_ids)
    timed = [cases[case]["unaided"]["seconds"] - cases[case]["assisted"]["seconds"]
             for case in sorted(paired_ids)
             if all(cases[case][arm]["judgment"] in DEFENSIBLE for arm in ARMS)]
    judgments = {arm: {label: 0 for label in sorted(JUDGMENTS)} for arm in ARM_ORDER}
    adjudicated = {arm: 0 for arm in ARM_ORDER}
    for arms in cases.values():
        for arm, item in arms.items():
            judgments[arm][item["judgment"]] += 1
            adjudicated[arm] += 1

    followups = {status: sum(row["followup_status"] == status for case, row in enrollment.items()
                              if case in enrolled_ids) for status in sorted(FOLLOWUP_STATUS)}
    adverse_events = {status: sum(row["adverse_event_status"] == status for case, row in enrollment.items()
                                   if case in enrolled_ids) for status in sorted(ADVERSE_STATUS)}
    adverse_reviews = {status: sum(row["adverse_review_status"] == status for case, row in enrollment.items()
                                    if case in enrolled_ids) for status in sorted(ADVERSE_REVIEW)}
    disputes = {status: sum(row["dispute_status"] == status for case, row in enrollment.items()
                            if case in enrolled_ids) for status in sorted(DISPUTE_STATUS)}
    result = {
        "screened": len(enrollment),
        "eligibility": {status: sum(row["eligibility"] == status for row in enrollment.values())
                        for status in sorted(ELIGIBILITY)},
        "eligible_screened": len(eligible_screened_ids),
        "enrolled_eligible_denominator": len(enrolled_ids),
        "enrollment_status": {status: sum(row["enrollment_status"] == status for case, row in enrollment.items()
                                          if case in eligible_screened_ids) for status in sorted(ENROLLMENT_STATUS)},
        "withdrawal_data_use": {status: sum(row["withdrawal_data_use"] == status for case, row in enrollment.items()
                                            if case in enrolled_ids) for status in sorted(WITHDRAWAL_DATA_USE)},
        "paired": len(paired_ids),
        "unpaired_case_ids": unpaired_ids,
        "cases_without_exposures": sorted(case for case in enrolled_ids if not cases.get(case)),
        "submitted_exposure_count": len(rows),
        "submitted_exposures_by_arm": submitted_by_arm,
        "submitted_judgments_by_arm": submitted_judgments,
        "prospective_scored_exposure_count": sum(len(arms) for arms in cases.values()),
        "prospective_excluded_exposures": excluded_exposures,
        "adjudicated_exposures_by_arm": adjudicated,
        "misdirected_exposures_by_arm": {arm: judgments[arm]["misdirected"] for arm in ARM_ORDER},
        "judgments_by_arm": judgments,
        "followup_status": followups,
        "dispute_status": disputes,
        "dispute_references": sorted(row["dispute_ref"] for case, row in enrollment.items()
                                      if case in enrolled_ids and row["dispute_ref"]),
        "adverse_event_status": adverse_events,
        "adverse_review_status": adverse_reviews,
        "pairs_with_two_defensible_checks": len(timed),
        "timing_measure": "active seconds from arm-specific evidence visibility to submitted first check (unaided is pre-recommendation; assisted is advice-exposed); not time to disposition",
        "paired_active_first_check_seconds_difference_unaided_minus_assisted": timed,
        "median_paired_active_first_check_seconds_difference": statistics.median(timed) if timed else None,
        "interpretation": "Prospective first-check review-time summary; missing, withdrawn, unpaired, disputed and unresolved cases remain in the enrolled denominator. Paired seconds are not total engineering time to a defensible disposition and do not certify safety.",
    }
    units = sorted({row["unit"] for row in enrollment.values()})
    event_shifts = sorted({row["event_shift"] for row in enrollment.values()})
    unit_event_shift_pairs = sorted({(row["unit"], row["event_shift"]) for row in enrollment.values()})
    exposure_rows = [
        {"case": case, "unit": enrollment[case]["unit"], "reviewer_shift": item["reviewer_shift"],
         "reviewer": item["reviewer"], "arm": arm, "judgment": item["judgment"]}
        for case, arms in cases.items() for arm, item in arms.items()
    ]
    reviewer_shifts = sorted({row["reviewer_shift"] for row in exposure_rows})
    unit_reviewer_shift_pairs = sorted({(row["unit"], row["reviewer_shift"]) for row in exposure_rows})
    result["strata"] = {
        "by_unit": {
            unit: summarize_stratum({case for case, row in enrollment.items() if row["unit"] == unit}, enrollment, cases)
            for unit in units
        },
        "by_event_shift": {
            event_shift: summarize_stratum({case for case, row in enrollment.items()
                                            if row["event_shift"] == event_shift}, enrollment, cases)
            for event_shift in event_shifts
        },
        "by_unit_and_event_shift": [
            {"unit": unit, "event_shift": event_shift,
             **summarize_stratum({case for case, row in enrollment.items()
                                  if row["unit"] == unit and row["event_shift"] == event_shift}, enrollment, cases)}
            for unit, event_shift in unit_event_shift_pairs
        ],
        "by_reviewer_shift": {
            shift: summarize_exposure_stratum([row for row in exposure_rows if row["reviewer_shift"] == shift])
            for shift in reviewer_shifts
        },
        "by_unit_and_reviewer_shift": [
            {"unit": unit, "reviewer_shift": shift,
             **summarize_exposure_stratum([row for row in exposure_rows
                                           if row["unit"] == unit and row["reviewer_shift"] == shift])}
            for unit, shift in unit_reviewer_shift_pairs
        ],
    }
    return result


def read_rows(path, expected_fields, parser):
    with open(path, newline="", encoding="utf-8-sig") as source:
        rows = csv.DictReader(source)
        if rows.fieldnames != expected_fields:
            parser.error("Use the columns produced by the matching --template option")
        return list(rows)


def read_source_map(path, enrollment_case_ids):
    mapping_path = Path(path).resolve()
    mapped = {}
    try:
        source = mapping_path.open(newline="", encoding="utf-8-sig")
    except OSError as exc:
        raise ValueError("Cannot read the local source-map CSV") from exc
    with source:
        rows = csv.DictReader(source)
        if rows.fieldnames != SOURCE_MAP_FIELDS:
            raise ValueError("Source map must have exactly these columns: case,source_id,path")
        for line, source_row in enumerate(rows, 2):
            case = (source_row.get("case") or "").strip()
            source_id = (source_row.get("source_id") or "").strip()
            source_path = (source_row.get("path") or "").strip()
            if not case or not source_id or "=" in source_id or not source_path:
                raise ValueError(f"Source-map line {line} needs case, source_id (without '=') and path")
            if case not in enrollment_case_ids:
                raise ValueError(f"Source-map line {line} refers to a case missing from the enrollment ledger")
            case_sources = mapped.setdefault(case, {})
            if source_id in case_sources:
                raise ValueError(f"Source-map line {line} repeats source ID {source_id} for case {case}")
            local_path = Path(source_path)
            case_sources[source_id] = local_path if local_path.is_absolute() else mapping_path.parent / local_path
    return mapped


def evidence_reference_hashes(value):
    """Return every exact SHA-256 token, or None when a marker is malformed or absent."""
    markers = re.findall(r"sha256\s*:", value, re.IGNORECASE)
    tokens = re.findall(r"sha256:([a-f\d]{64})(?![a-f\d])", value, re.IGNORECASE)
    if not markers or len(tokens) != len(markers):
        return None
    return {token.lower() for token in tokens}


def audit_case_bundles(enrollment_rows, directory, source_map_path=None, exposure_rows=(), paired_sessions=None):
    """Link study IDs to local Plant Case bundles and audit their process records."""
    case_directory = Path(directory)
    if not case_directory.is_dir():
        raise ValueError("--case-bundles must name an existing directory")
    verifier = Path(__file__).resolve().parent.parent / "tools" / "verify-plant-case.mjs"
    if not verifier.is_file():
        raise ValueError("Plant Case verifier is unavailable")

    enrollment = {}
    for source in enrollment_rows:
        row = {key: (source.get(key) or "").strip() for key in ENROLLMENT_FIELDS}
        enrollment[row["case"]] = row
    source_map = read_source_map(source_map_path, set(enrollment)) if source_map_path else {}
    exposures_by_case = {}
    for line, source in enumerate(exposure_rows, 2):
        row = {key: (source.get(key) or "").strip() for key in FIELDS}
        exposures_by_case.setdefault(row["case"], []).append((line, row))
    bundle_paths = {}
    unreadable_files = []
    for path in sorted(case_directory.glob("*.json")):
        try:
            if path.stat().st_size > 32 * 1024 * 1024:
                unreadable_files.append({"file": path.name, "reason": "bundle_over_size_limit"})
                continue
            candidate = json.loads(path.read_text(encoding="utf-8-sig"))
            case_id = candidate.get("caseId") if isinstance(candidate, dict) else None
            if not isinstance(case_id, str) or not case_id.strip():
                unreadable_files.append({"file": path.name, "reason": "case_id_missing"})
                continue
            bundle_paths.setdefault(case_id, []).append(path)
        except (OSError, UnicodeError, json.JSONDecodeError):
            unreadable_files.append({"file": path.name, "reason": "json_unreadable"})

    report_cases = []
    missing_case_ids = []
    duplicate_case_ids = []
    ledger_followup_mismatches = []
    drift_gate_violations = []
    evidence_reference_violations = []
    exposure_basis_violations = []
    source_files_provided = 0
    source_files_verified = 0
    registered_sources = 0
    exposure_basis_versions = {"v2_request_bound": 0, "legacy_v1_unbound_request": 0, "paired_session_v1": 0}
    for case_id, row in sorted(enrollment.items()):
        paths = bundle_paths.get(case_id, [])
        required = row["eligibility"] == "eligible" and row["enrollment_status"] != "not_enrolled"
        if not paths:
            if required:
                missing_case_ids.append(case_id)
            report_cases.append({
                "case": case_id,
                "enrollment_status": row["enrollment_status"],
                "followup_status": row["followup_status"],
                "bundle_integrity": "missing" if required else "not_expected",
                "source_bytes": "not_checked",
                "process_audit": "unavailable",
                "status": "incomplete" if required else "not_expected",
            })
            continue
        if len(paths) > 1:
            duplicate_case_ids.append(case_id)
            report_cases.append({
                "case": case_id,
                "enrollment_status": row["enrollment_status"],
                "followup_status": row["followup_status"],
                "bundle_integrity": "duplicate",
                "source_bytes": "not_checked",
                "process_audit": "unavailable",
                "status": "inconsistent",
            })
            continue

        path = paths[0]
        try:
            verify_command = ["node", "--experimental-strip-types", str(verifier), str(path)]
            for source_id, source_path in sorted(source_map.get(case_id, {}).items()):
                verify_command.extend(["--source", f"{source_id}={source_path}"])
            verified = subprocess.run(
                verify_command,
                capture_output=True, text=True, timeout=30, check=False,
            )
            bundle_report = json.loads(verified.stdout)
        except (OSError, subprocess.TimeoutExpired, json.JSONDecodeError):
            bundle_report = {"status": "invalid", "bundle": {"status": "invalid"}}
        if not isinstance(bundle_report, dict):
            bundle_report = {"status": "invalid", "bundle": {"status": "invalid"}}

        try:
            bundle = json.loads(path.read_text(encoding="utf-8-sig"))
        except (OSError, UnicodeError, json.JSONDecodeError):
            bundle = {}
        review = bundle.get("record", {}).get("review", {}) if isinstance(bundle, dict) else {}
        checks = review.get("checks", []) if isinstance(review, dict) else []
        if not isinstance(checks, list):
            checks = []
        gate_failures = []
        for index, check in enumerate(checks):
            if not isinstance(check, dict):
                continue
            drift = check.get("driftAudit")
            result = drift.get("result") if isinstance(drift, dict) else None
            outcome = check.get("outcome")
            if isinstance(result, dict) and result.get("comparable") is False and \
                    (not isinstance(outcome, dict) or str(outcome.get("status", "")).casefold() != "inconclusive"):
                gate_failures.append(index)
        if gate_failures:
            drift_gate_violations.append({"case": case_id, "check_indexes": gate_failures})

        ledger_followup = row["followup_status"]
        has_followup = bool(checks)
        mismatch = (ledger_followup in {"comparable", "non-comparable"} and not has_followup) or \
            (ledger_followup in {"pending", "missing", "not_applicable"} and has_followup)
        if mismatch:
            ledger_followup_mismatches.append(case_id)

        process_status = bundle_report.get("processAudit", {}).get("status", "unavailable")
        process_findings = bundle_report.get("processAudit", {}).get("findings", [])
        prospective_exclusion_reason = None
        paired_case_sessions = [session for (session_case, _reviewer, _arm), session in (paired_sessions or {}).items()
                                if session_case == case_id]
        action = review.get("action") if isinstance(review, dict) else None
        action_time = action.get("time") if isinstance(action, dict) else None
        action_precedes_paired_review = isinstance(action_time, (int, float)) and any(
            (submitted_ms := parse_time(session.get("submittedAt", ""), "paired submittedAt")) is not None and
            submitted_ms * 1000 > action_time for session in paired_case_sessions)
        if exposures_by_case.get(case_id) and action_precedes_paired_review:
            prospective_exclusion_reason = "historical_action_precedes_paired_review"
        elif exposures_by_case.get(case_id) and isinstance(process_findings, list) and any(
            isinstance(finding, dict) and finding.get("code") == "action_precedes_independent_review"
            for finding in process_findings
        ):
            prospective_exclusion_reason = "historical_action_precedes_independent_review"
        bundle_integrity = bundle_report.get("bundle", {}).get("status", "invalid")
        reference_status = bundle_report.get("references", {}).get("status", "unavailable")
        sources = bundle_report.get("sources", {})
        registered_fingerprints = {
            source.get("sha256", "").lower()
            for source in (bundle.get("sources", []) if isinstance(bundle, dict) else [])
            if isinstance(source, dict) and re.fullmatch(r"[a-f\d]{64}", str(source.get("sha256", "")), re.IGNORECASE)
        }
        case_reference_violations = []
        case_basis_violations = []
        case_basis_versions = set()
        for exposure_line, exposure_row in exposures_by_case.get(case_id, []):
            referenced = evidence_reference_hashes(exposure_row["evidence_ref"])
            if referenced is None or not referenced.issubset(registered_fingerprints):
                case_reference_violations.append({
                    "case": case_id,
                    "exposure_line": exposure_line,
                    "reason": "evidence_ref_sha256_missing_malformed_or_unregistered",
                })
            independent = review.get("shadow", {}).get("independent", {}) if isinstance(review, dict) else {}
            paired = (paired_sessions or {}).get((case_id, exposure_row["reviewer"], exposure_row["arm"]))
            try:
                basis_version = "paired_session_v1" if paired and paired.get("basisSha256", "").lower() == exposure_row["exposure_basis_sha256"].lower() else shadow_exposure_basis_version(review, exposure_row["exposure_basis_sha256"])
            except (AttributeError, TypeError, ValueError):
                basis_version = None
            paired_matches = bool(paired and paired.get("reviewerShift") == exposure_row["reviewer_shift"] and
                parse_time(paired.get("startedAt", ""), "paired startedAt") == parse_time(exposure_row["started_at"], "started_at") and
                parse_time(paired.get("submittedAt", ""), "paired submittedAt") == parse_time(exposure_row["submitted_at"], "submitted_at") and
                str(paired.get("elapsedSeconds")) == exposure_row["elapsed_seconds"] and
                str(paired.get("activeSeconds")) == exposure_row["active_seconds"] and
                paired.get("adviceVisibleBeforeStart") is (exposure_row["arm"] == "assisted"))
            if paired and (basis_version != "paired_session_v1" or not paired_matches):
                case_basis_violations.append({"case": case_id, "exposure_line": exposure_line,
                                              "reason": "paired_session_metadata_or_basis_does_not_match_exposure"})
            elif not paired and (not isinstance(independent, dict) or basis_version is None):
                case_basis_violations.append({"case": case_id, "exposure_line": exposure_line,
                                              "reason": "exposure_basis_missing_or_mismatched"})
            elif not paired and not exposure_matches_case_review(exposure_row, independent):
                case_basis_violations.append({"case": case_id, "exposure_line": exposure_line,
                                              "reason": "exposure_metadata_does_not_match_case_review"})
            else:
                exposure_basis_versions[basis_version] += 1
                case_basis_versions.add(basis_version)
        evidence_reference_violations.extend(case_reference_violations)
        exposure_basis_violations.extend(case_basis_violations)
        evidence_reference_status = "inconsistent" if case_reference_violations else \
            ("verified" if exposures_by_case.get(case_id) else "not_applicable")
        registered = sources.get("registered", 0) if isinstance(sources, dict) else 0
        provided = sources.get("provided", 0) if isinstance(sources, dict) else 0
        source_status = sources.get("status", "unavailable") if source_map_path is not None else "not_checked"
        verified_sources = sources.get("verified", 0) if isinstance(sources, dict) else 0
        registered_sources += registered
        source_files_provided += provided if source_map_path is not None else 0
        source_files_verified += verified_sources if source_map_path is not None else 0
        if bundle_integrity != "verified" or process_status == "inconsistent" or gate_failures or \
                source_status == "invalid" or case_reference_violations or case_basis_violations:
            case_status = "inconsistent"
        elif process_status != "consistent" or reference_status != "verified" or mismatch or \
                (source_map_path is not None and source_status != "verified"):
            case_status = "incomplete"
        else:
            case_status = "consistent"
        report_cases.append({
            "case": case_id,
            "enrollment_status": row["enrollment_status"],
            "followup_status": ledger_followup,
            "bundle_integrity": bundle_integrity,
            "reference_status": reference_status,
            "source_bytes": source_status,
            "exposure_evidence_references": evidence_reference_status,
            "exposure_basis": "inconsistent" if case_basis_violations else
                (next(iter(case_basis_versions)) if len(case_basis_versions) == 1 else
                 "mixed_basis_versions" if case_basis_versions else "not_applicable"),
            "registered_sources": registered,
            "provided_sources": provided if source_map_path is not None else 0,
            "verified_sources": verified_sources if source_map_path is not None else 0,
            "process_audit": process_status,
            "prospective_exclusion_reason": prospective_exclusion_reason,
            "recorded_checks": len(checks),
            "status": case_status,
        })

    unmatched_case_ids = sorted(set(bundle_paths) - set(enrollment))
    unmatched_source_map_case_ids = sorted(set(source_map) - set(bundle_paths))
    all_case_statuses = {case["status"] for case in report_cases}
    if unreadable_files or duplicate_case_ids or drift_gate_violations or evidence_reference_violations or exposure_basis_violations or \
            unmatched_source_map_case_ids or "inconsistent" in all_case_statuses:
        status = "inconsistent"
    elif missing_case_ids or unmatched_case_ids or ledger_followup_mismatches or "incomplete" in all_case_statuses:
        status = "incomplete"
    else:
        status = "consistent"
    return {
        "status": status,
        "case_bundle_count": sum(len(paths) for paths in bundle_paths.values()),
        "enrolled_case_count": sum(row["eligibility"] == "eligible" and row["enrollment_status"] != "not_enrolled"
                                    for row in enrollment.values()),
        "missing_enrolled_case_ids": sorted(missing_case_ids),
        "duplicate_case_ids": sorted(duplicate_case_ids),
        "unmatched_case_ids": unmatched_case_ids,
        "unmatched_source_map_case_ids": unmatched_source_map_case_ids,
        "unreadable_files": unreadable_files,
        "ledger_followup_mismatches": sorted(ledger_followup_mismatches),
        "drift_gate_violations": drift_gate_violations,
        "evidence_reference_violations": evidence_reference_violations,
        "exposure_basis_violations": exposure_basis_violations,
        "exposure_basis_versions": exposure_basis_versions,
        "source_mapping_supplied": source_map_path is not None,
        "registered_sources": registered_sources,
        "provided_sources": source_files_provided,
        "verified_sources": source_files_verified,
        "source_bytes_checked": source_files_verified > 0,
        "all_registered_source_bytes_verified": source_map_path is not None and registered_sources > 0 and
            source_files_verified == registered_sources,
        "cases": report_cases,
        "limits": [
            "Source files are opened only when they are named in the explicit local source map; unlisted source bytes remain unchecked.",
            "This audit checks record consistency only and does not establish site approval, usefulness, safety, or field efficacy.",
        ],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_file", nargs="?", help="Timed exposure rows")
    parser.add_argument("--enrollment", help="Required full screened/enrolled case ledger")
    parser.add_argument("--case-bundles", help="Optional directory of exported Plant Case JSON bundles; exact case IDs link the files to the enrollment ledger")
    parser.add_argument("--study-cases", help="Optional directory of paired reviewer session envelopes")
    parser.add_argument("--source-map", help="Optional local CSV map with columns case,source_id,path; relative paths resolve from the map file")
    parser.add_argument("--protocol-freeze", help="Optional frozen protocol JSON; verifies protocol/scorer hashes and exposure start times")
    parser.add_argument("--protocol", help="Completed protocol file paired with --protocol-freeze")
    parser.add_argument("--template", action="store_true", help="Print timed exposure columns")
    parser.add_argument("--enrollment-template", action="store_true", help="Print full enrollment ledger columns")
    parser.add_argument("--source-map-template", action="store_true", help="Print local Plant Case source-map columns")
    args = parser.parse_args()
    if args.template:
        csv.writer(sys.stdout).writerow(FIELDS)
    elif args.enrollment_template:
        csv.writer(sys.stdout).writerow(ENROLLMENT_FIELDS)
    elif args.source_map_template:
        csv.writer(sys.stdout).writerow(SOURCE_MAP_FIELDS)
    elif args.csv_file and args.enrollment:
        try:
            if args.source_map and not args.case_bundles:
                parser.error("--source-map requires --case-bundles")
            if bool(args.protocol_freeze) != bool(args.protocol):
                parser.error("--protocol-freeze and --protocol must be supplied together")
            exposures = read_rows(args.csv_file, FIELDS, parser)
            enrollments = read_rows(args.enrollment, ENROLLMENT_FIELDS, parser)
            case_audit = None
            prospective_exclusion_reasons = {}
            paired_sessions = read_paired_sessions(args.study_cases)
            if args.case_bundles:
                case_audit = audit_case_bundles(
                    enrollments, args.case_bundles, args.source_map, exposures, paired_sessions,
                )
                prospective_exclusion_reasons = {
                    case["case"]: case["prospective_exclusion_reason"]
                    for case in case_audit["cases"]
                    if case.get("prospective_exclusion_reason")
                }
            result = score(exposures, enrollments, prospective_exclusion_reasons)
            if args.protocol_freeze:
                result["protocol_freeze"] = verify_protocol_freeze(
                    args.protocol_freeze, args.protocol, exposures, enrollments,
                )
            if case_audit is not None:
                result["plant_case_audit"] = case_audit
            print(json.dumps(result, indent=2))
            if args.case_bundles and result["plant_case_audit"]["status"] == "inconsistent":
                sys.exit(1)
            if args.case_bundles and result["plant_case_audit"]["status"] == "incomplete":
                sys.exit(2)
        except (ValueError, OSError, csv.Error) as exc:
            parser.error(str(exc))
    else:
        parser.error("Supply exposure CSV and --enrollment ledger, or request a template")
