import json
import csv
import hashlib
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from score_shadow_reviews import ENROLLMENT_FIELDS, FIELDS, JUDGMENTS, SOURCE_MAP_FIELDS, audit_case_bundles, score, shadow_exposure_basis_sha256, shadow_exposure_basis_version, verify_protocol_freeze
from shadow_analysis_manifest import analysis_identity


def enrollment(case, **changes):
    row = {
        "case": case, "unit": "unit-1", "event_shift": "day", "screened_at": "2026-10-01T09:59:00Z",
        "enrolled_at": "2026-10-01T10:00:00Z", "eligibility": "eligible",
        "enrollment_status": "completed", "withdrawal_reason": "", "withdrawn_at": "",
        "withdrawal_data_use": "not_applicable",
        "followup_status": "comparable",
        "dispute_status": "none", "dispute_ref": "",
        "adverse_event_status": "none", "adverse_review_status": "no_issue",
    }
    return {**row, **changes}


def exposure(case, arm, reviewer, seconds, judgment="useful", elapsed_seconds=None, reviewer_shift="day"):
    elapsed_seconds = elapsed_seconds or seconds
    start = "2026-10-01T10:00:00Z"
    minute = elapsed_seconds // 60
    second = elapsed_seconds % 60
    end = f"2026-10-01T10:{minute:02d}:{second:02d}Z"
    return {"case": case, "reviewer": reviewer, "reviewer_shift": reviewer_shift, "arm": arm, "started_at": start,
            "submitted_at": end, "elapsed_seconds": str(elapsed_seconds), "active_seconds": str(seconds), "judgment": judgment,
            "evidence_ref": "trend-sha256:abc", "exposure_basis_sha256": "a" * 64, "adjudicator": "blind adjudicator"}


def case_exposure_basis(case, source_hash):
    return shadow_exposure_basis_sha256({
        "id": case, "baseline": {"sha256": source_hash, "window": {"loop": "loop-1"}},
        "advice": {"action": "", "hypotheses": []}, "checks": [],
        "shadow": {"frozenAt": "2026-12-04T12:00:00.000Z", "independent": {
            "reviewer": "reviewer-a", "reviewerShift": "day", "firstCheck": "check",
            "startedAt": "2026-12-04T12:00:01.000Z", "recordedAt": "2026-12-04T12:00:31.000Z",
            "elapsedSeconds": 30, "activeSeconds": 30}},
    })


class ShadowReviewLedgerTests(unittest.TestCase):
    def test_v2_exposure_fingerprint_binds_the_actual_request_mapping_and_reads_legacy_v1(self):
        review = {
            "id": "case-map",
            "baseline": {"sha256": "a" * 64, "window": {"loop": "loop-1"},
                         "mapping": {"pv": "PV", "sp": "SP", "request": "OP-A"}},
            "advice": {"action": "check", "hypotheses": []},
            "shadow": {"frozenAt": "2026-10-01T09:00:00Z", "independent": {
                "reviewer": "reviewer-a", "reviewerShift": "day", "firstCheck": "check",
                "startedAt": "2026-10-01T09:00:01Z", "recordedAt": "2026-10-01T09:00:31Z",
                "elapsedSeconds": 30, "activeSeconds": 30,
            }},
        }
        v2 = shadow_exposure_basis_sha256(review)
        v1 = shadow_exposure_basis_sha256(review, "v1")
        self.assertEqual(shadow_exposure_basis_version(review, v2), "v2_request_bound")
        self.assertEqual(shadow_exposure_basis_version(review, v1), "legacy_v1_unbound_request")
        review["baseline"]["mapping"]["request"] = "OP-B"
        self.assertNotEqual(shadow_exposure_basis_sha256(review), v2)
        self.assertEqual(shadow_exposure_basis_sha256(review, "v1"), v1)

    def test_cli_scores_against_frozen_protocol_and_rejects_pre_freeze_exposure(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            protocol = root / "protocol.md"
            protocol.write_text("frozen protocol bytes", encoding="utf-8")
            freeze_path = root / "freeze.json"
            scorer_path = Path(__file__).resolve().parent / "score_shadow_reviews.py"
            template_path = Path(__file__).resolve().parent / "benchmarks" / "shadow-review-preregistration-template.md"
            freeze = {
                "status": "ready_for_human_review",
                "protocol": {"sha256": hashlib.sha256(protocol.read_bytes()).hexdigest()},
                "analysis": analysis_identity(),
                "template": {"sha256": hashlib.sha256(template_path.read_bytes()).hexdigest()},
                "frozen_at_utc": "2026-10-01T09:58:00Z",
            }
            freeze_path.write_text(json.dumps(freeze), encoding="utf-8")
            exposures_path = root / "exposures.csv"
            with exposures_path.open("w", newline="", encoding="utf-8") as stream:
                writer = csv.DictWriter(stream, fieldnames=FIELDS)
                writer.writeheader()
                writer.writerow(exposure("case-one", "unaided", "reviewer-a", 30))
            enrollment_path = root / "enrollment.csv"
            with enrollment_path.open("w", newline="", encoding="utf-8") as stream:
                writer = csv.DictWriter(stream, fieldnames=ENROLLMENT_FIELDS)
                writer.writeheader()
                writer.writerow(enrollment("case-one", enrollment_status="enrolled", followup_status="pending"))
            command = [sys.executable, str(scorer_path), str(exposures_path), "--enrollment", str(enrollment_path),
                       "--protocol-freeze", str(freeze_path), "--protocol", str(protocol)]
            project_root = Path(__file__).resolve().parents[2]
            verified = subprocess.run(command, cwd=project_root, capture_output=True, text=True)
            self.assertEqual(verified.returncode, 0, verified.stderr)
            freeze_report = json.loads(verified.stdout)["protocol_freeze"]
            self.assertEqual(freeze_report["status"], "verified")
            self.assertEqual(freeze_report["chronology_checked_screening_records"], 1)
            self.assertEqual(freeze_report["chronology_checked_enrollment_records"], 1)

            freeze["frozen_at_utc"] = "2026-10-01T09:59:00Z"
            freeze_path.write_text(json.dumps(freeze), encoding="utf-8")
            rejected = subprocess.run(command, cwd=project_root, capture_output=True, text=True)
            self.assertEqual(rejected.returncode, 2)
            self.assertIn("screened before the protocol freeze", rejected.stderr)

    def test_protocol_freeze_matches_protocol_scorer_template_and_exposure_chronology(self):
        with tempfile.TemporaryDirectory() as temporary:
            protocol = Path(temporary) / "protocol.md"
            protocol.write_text("frozen protocol", encoding="utf-8")
            template = Path(__file__).resolve().parent / "benchmarks" / "shadow-review-preregistration-template.md"
            freeze = Path(temporary) / "freeze.json"
            frozen_identity = analysis_identity()
            freeze_record = {
                "status": "ready_for_human_review",
                "protocol": {"sha256": hashlib.sha256(protocol.read_bytes()).hexdigest()},
                "analysis": frozen_identity,
                "template": {"sha256": hashlib.sha256(template.read_bytes()).hexdigest()},
                "frozen_at_utc": "2026-10-01T09:00:00Z",
            }
            freeze.write_text(json.dumps(freeze_record), encoding="utf-8")
            valid = verify_protocol_freeze(freeze, protocol, [exposure("case", "unaided", "reviewer", 30)])
            self.assertEqual(valid["status"], "verified")
            self.assertEqual(valid["analysis_component_count"], len(frozen_identity["components"]))
            self.assertFalse(valid["approval_authenticated"])

            earlier = exposure("case", "unaided", "reviewer", 30)
            earlier["started_at"] = "2026-10-01T08:59:59Z"
            with self.assertRaisesRegex(ValueError, "started before"):
                verify_protocol_freeze(freeze, protocol, [earlier])

            screen_before_freeze = enrollment("case", screened_at="2026-10-01T08:59:59Z")
            with self.assertRaisesRegex(ValueError, "screened before"):
                verify_protocol_freeze(freeze, protocol, [], [screen_before_freeze])

            protocol.write_text("changed protocol", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "differ from"):
                verify_protocol_freeze(freeze, protocol, [])
            protocol.write_text("frozen protocol", encoding="utf-8")
            tampered_identity = analysis_identity()
            tampered_identity["components"][1]["sha256"] = "0" * 64
            freeze_record["analysis"] = tampered_identity
            freeze.write_text(json.dumps(freeze_record), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "audit code differs"):
                verify_protocol_freeze(freeze, protocol, [])

    def test_case_bundle_audit_links_complete_records_to_study_ids(self):
        with tempfile.TemporaryDirectory() as temporary:
            case_dir = Path(temporary)
            (case_dir / "case-one.json").write_text(json.dumps({"caseId": "case-one", "record": {"review": {"checks": []}}}))
            verified = {
                "status": "verified", "bundle": {"status": "verified"},
                "sources": {"registered": 0},
                "references": {"status": "verified"},
                "processAudit": {"status": "consistent"},
            }
            completed = subprocess.CompletedProcess([], 0, json.dumps(verified), "")
            with patch("score_shadow_reviews.subprocess.run", return_value=completed):
                report = audit_case_bundles([enrollment("case-one", followup_status="pending")], case_dir)
        self.assertEqual(report["status"], "consistent")
        self.assertEqual(report["enrolled_case_count"], 1)
        self.assertEqual(report["cases"][0]["bundle_integrity"], "verified")
        self.assertEqual(report["cases"][0]["source_bytes"], "not_checked")

    def test_case_bundle_audit_reports_missing_enrolled_cases(self):
        with tempfile.TemporaryDirectory() as temporary:
            report = audit_case_bundles([enrollment("missing")], temporary)
        self.assertEqual(report["status"], "incomplete")
        self.assertEqual(report["missing_enrolled_case_ids"], ["missing"])
        self.assertEqual(report["cases"][0]["status"], "incomplete")

    def test_case_bundle_audit_invokes_the_real_local_verifier(self):
        with tempfile.TemporaryDirectory() as temporary:
            case_dir = Path(temporary)
            bundle_path = case_dir / "case-one.json"
            project_root = Path(__file__).resolve().parents[1]
            source_path = Path(temporary) / "baseline.csv"
            source_path.write_bytes(b"timestamp,pv,sp\n2026-12-04T00:00:00Z,1,1\n")
            source_hash = hashlib.sha256(source_path.read_bytes()).hexdigest()
            source_map_path = Path(temporary) / "sources.csv"
            with source_map_path.open("w", newline="", encoding="utf-8") as stream:
                writer = csv.writer(stream)
                writer.writerow(["case", "source_id", "path"])
                writer.writerow(["case-one", "baseline", source_path.name])
            script = """
import { writeFileSync } from 'node:fs';
import { createPlantCaseBundle } from './src/lib/plantCase.ts';
const sha = '__SOURCE_HASH__';
const bundle = await createPlantCaseBundle({
  caseId: 'case-one', createdAt: '2026-12-04T12:00:00.000Z',
  sources: [{ id: 'baseline', name: 'baseline.csv', sha256: sha }],
  record: { review: {
    id: 'case-one', baseline: { sha256: sha, window: { loop: 'loop-1' } }, advice: { action: '', hypotheses: [] }, checks: [],
    shadow: { frozenAt: '2026-12-04T12:00:00.000Z', independent: { reviewer: 'reviewer-a', reviewerShift: 'day', firstCheck: 'check', startedAt: '2026-12-04T12:00:01.000Z', recordedAt: '2026-12-04T12:00:31.000Z', elapsedSeconds: 30, activeSeconds: 30 } },
    events: [
      { id: 'baseline-event', kind: 'baseline_imported', recordedAt: '2026-12-04T12:00:00.000Z', sourceSha256: [sha] },
      { id: 'independent-event', kind: 'independent_check', recordedAt: '2026-12-04T12:00:31.000Z', actor: 'reviewer-a', detail: 'check', sourceSha256: [sha] },
    ],
  } },
});
writeFileSync(process.argv[1], JSON.stringify(bundle));
""".replace("__SOURCE_HASH__", source_hash)
            subprocess.run(
                ["node", "--experimental-strip-types", "-e", script, str(bundle_path)],
                cwd=project_root, check=True, capture_output=True, text=True,
            )
            report = audit_case_bundles([enrollment("case-one", followup_status="pending")], case_dir, source_map_path)
            self.assertEqual(report["status"], "consistent", report)
            self.assertEqual(report["cases"][0]["bundle_integrity"], "verified")
            self.assertEqual(report["cases"][0]["reference_status"], "verified")
            self.assertEqual(report["cases"][0]["source_bytes"], "verified")
            study_row = exposure("case-one", "unaided", "reviewer-a", 30)
            study_row["started_at"] = "2026-12-04T12:00:01.000Z"
            study_row["submitted_at"] = "2026-12-04T12:00:31.000Z"
            study_row["evidence_ref"] = f"baseline.csv (sha256:{source_hash})"
            study_row["exposure_basis_sha256"] = case_exposure_basis("case-one", source_hash)
            linked = audit_case_bundles([enrollment("case-one", followup_status="pending")], case_dir,
                                        source_map_path, [study_row])
            self.assertEqual(linked["status"], "consistent")
            self.assertEqual(linked["cases"][0]["exposure_evidence_references"], "verified")
            study_row["reviewer"] = "different-reviewer"
            mismatched_metadata = audit_case_bundles(
                [enrollment("case-one", followup_status="pending")], case_dir, source_map_path, [study_row],
            )
            self.assertEqual(mismatched_metadata["status"], "inconsistent")
            self.assertEqual(mismatched_metadata["exposure_basis_violations"][0]["reason"],
                             "exposure_metadata_does_not_match_case_review")
            study_row["reviewer"] = "reviewer-a"
            study_row["arm"] = "assisted"
            unsupported_arm = audit_case_bundles(
                [enrollment("case-one", followup_status="pending")], case_dir, source_map_path, [study_row],
            )
            self.assertEqual(unsupported_arm["status"], "inconsistent")
            self.assertEqual(unsupported_arm["exposure_basis_violations"][0]["reason"],
                             "exposure_metadata_does_not_match_case_review")
            study_row["arm"] = "unaided"
            study_row["exposure_basis_sha256"] = "f" * 64
            mismatched_basis = audit_case_bundles([enrollment("case-one", followup_status="pending")], case_dir,
                                                  source_map_path, [study_row])
            self.assertEqual(mismatched_basis["status"], "inconsistent")
            self.assertEqual(mismatched_basis["exposure_basis_violations"][0]["reason"],
                             "exposure_basis_missing_or_mismatched")
            study_row["exposure_basis_sha256"] = case_exposure_basis("case-one", source_hash)
            study_row["evidence_ref"] = "other.csv (sha256:" + "f" * 64 + ")"
            unlinked = audit_case_bundles([enrollment("case-one", followup_status="pending")], case_dir,
                                          source_map_path, [study_row])
            self.assertEqual(unlinked["status"], "inconsistent")
            self.assertEqual(unlinked["evidence_reference_violations"][0]["reason"],
                             "evidence_ref_sha256_missing_malformed_or_unregistered")
            study_row["evidence_ref"] = f"baseline.csv (sha256:{source_hash}); other (sha256:{'f' * 64})"
            mixed = audit_case_bundles([enrollment("case-one", followup_status="pending")], case_dir,
                                       source_map_path, [study_row])
            self.assertEqual(mixed["status"], "inconsistent")
            self.assertEqual(mixed["evidence_reference_violations"][0]["reason"],
                             "evidence_ref_sha256_missing_malformed_or_unregistered")
            for malformed in ("sha256:" + source_hash[:-1], "sha256:" + source_hash + "f"):
                study_row["evidence_ref"] = f"baseline.csv (sha256:{source_hash}); malformed ({malformed})"
                rejected_format = audit_case_bundles(
                    [enrollment("case-one", followup_status="pending")], case_dir, source_map_path, [study_row],
                )
                self.assertEqual(rejected_format["status"], "inconsistent")
                self.assertEqual(rejected_format["evidence_reference_violations"][0]["reason"],
                                 "evidence_ref_sha256_missing_malformed_or_unregistered")
            self.assertTrue(report["source_bytes_checked"])
            self.assertEqual(report["verified_sources"], 1)
            source_map_path.write_text("case,source_id,path\n", encoding="utf-8")
            incomplete = audit_case_bundles([enrollment("case-one", followup_status="pending")], case_dir, source_map_path)
            self.assertEqual(incomplete["status"], "incomplete")
            self.assertEqual(incomplete["cases"][0]["source_bytes"], "incomplete")
            self.assertFalse(incomplete["all_registered_source_bytes_verified"])
            with source_map_path.open("w", newline="", encoding="utf-8") as stream:
                writer = csv.writer(stream)
                writer.writerow(SOURCE_MAP_FIELDS)
                writer.writerow(["case-one", "baseline", source_path.name])
            source_path.write_bytes(b"changed source bytes\n")
            mismatched = audit_case_bundles([enrollment("case-one", followup_status="pending")], case_dir, source_map_path)
            self.assertEqual(mismatched["status"], "inconsistent")
            self.assertEqual(mismatched["cases"][0]["source_bytes"], "invalid")
            self.assertEqual(mismatched["verified_sources"], 0)

    def test_site_study_cli_combines_enrollment_with_real_case_bundle(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            cases_dir = root / "cases"
            cases_dir.mkdir()
            bundle_path = cases_dir / "case-one.json"
            project_root = Path(__file__).resolve().parents[1]
            source_path = root / "baseline.csv"
            source_path.write_bytes(b"timestamp,pv,sp\n2026-12-04T00:00:00Z,1,1\n")
            source_hash = hashlib.sha256(source_path.read_bytes()).hexdigest()
            source_map_path = root / "sources.csv"
            with source_map_path.open("w", newline="", encoding="utf-8") as stream:
                writer = csv.writer(stream)
                writer.writerow(SOURCE_MAP_FIELDS)
                writer.writerow(["case-one", "baseline", source_path.name])
            script = """
import { writeFileSync } from 'node:fs';
import { createPlantCaseBundle } from './src/lib/plantCase.ts';
const sha = '__SOURCE_HASH__';
const bundle = await createPlantCaseBundle({
  caseId: 'case-one', createdAt: '2026-12-04T12:00:00.000Z',
  sources: [{ id: 'baseline', name: 'baseline.csv', sha256: sha }],
  record: { review: {
    id: 'case-one', baseline: { sha256: sha, window: { loop: 'loop-1' } }, advice: { action: '', hypotheses: [] }, checks: [],
    shadow: { frozenAt: '2026-12-04T12:00:00.000Z', independent: { reviewer: 'reviewer-a', reviewerShift: 'day', firstCheck: 'check', startedAt: '2026-12-04T12:00:01.000Z', recordedAt: '2026-12-04T12:00:31.000Z', elapsedSeconds: 30, activeSeconds: 30 } },
    events: [
      { id: 'baseline-event', kind: 'baseline_imported', recordedAt: '2026-12-04T12:00:00.000Z', sourceSha256: [sha] },
      { id: 'independent-event', kind: 'independent_check', recordedAt: '2026-12-04T12:00:31.000Z', actor: 'reviewer-a', detail: 'check', sourceSha256: [sha] },
    ],
  } },
});
writeFileSync(process.argv[1], JSON.stringify(bundle));
""".replace("__SOURCE_HASH__", source_hash)
            subprocess.run(
                ["node", "--experimental-strip-types", "-e", script, str(bundle_path)],
                cwd=project_root, check=True, capture_output=True, text=True,
            )
            exposure_path = root / "exposures.csv"
            with exposure_path.open("w", newline="", encoding="utf-8") as stream:
                writer = csv.DictWriter(stream, fieldnames=FIELDS)
                writer.writeheader()
                study_row = exposure("case-one", "unaided", "reviewer-a", 30)
                study_row["started_at"] = "2026-12-04T12:00:01.000Z"
                study_row["submitted_at"] = "2026-12-04T12:00:31.000Z"
                study_row["evidence_ref"] = f"baseline.csv (sha256:{source_hash})"
                study_row["exposure_basis_sha256"] = case_exposure_basis("case-one", source_hash)
                writer.writerow(study_row)
            enrollment_path = root / "enrollment.csv"
            with enrollment_path.open("w", newline="", encoding="utf-8") as stream:
                writer = csv.DictWriter(stream, fieldnames=ENROLLMENT_FIELDS)
                writer.writeheader()
                writer.writerow(enrollment("case-one", enrollment_status="enrolled", followup_status="pending"))
            completed = subprocess.run(
                [sys.executable, str(Path(__file__).resolve().parent / "score_shadow_reviews.py"),
                 str(exposure_path), "--enrollment", str(enrollment_path), "--case-bundles", str(cases_dir),
                 "--source-map", str(source_map_path)],
                cwd=project_root, capture_output=True, text=True,
            )
            self.assertEqual(completed.returncode, 0, completed.stderr)
            report = json.loads(completed.stdout)
            self.assertEqual(report["enrolled_eligible_denominator"], 1)
            self.assertEqual(report["plant_case_audit"]["status"], "consistent")
            self.assertEqual(report["plant_case_audit"]["cases"][0]["bundle_integrity"], "verified")
            self.assertEqual(report["plant_case_audit"]["cases"][0]["source_bytes"], "verified")
            self.assertEqual(report["plant_case_audit"]["cases"][0]["exposure_evidence_references"], "verified")
            self.assertEqual(report["plant_case_audit"]["verified_sources"], 1)
            self.assertTrue(report["plant_case_audit"]["all_registered_source_bytes_verified"])
            with exposure_path.open("w", newline="", encoding="utf-8") as stream:
                writer = csv.DictWriter(stream, fieldnames=FIELDS)
                writer.writeheader()
                study_row = exposure("case-one", "unaided", "reviewer-a", 30)
                study_row["evidence_ref"] = "other.csv (sha256:" + "f" * 64 + ")"
                writer.writerow(study_row)
            rejected = subprocess.run(
                [sys.executable, str(Path(__file__).resolve().parent / "score_shadow_reviews.py"),
                 str(exposure_path), "--enrollment", str(enrollment_path), "--case-bundles", str(cases_dir),
                 "--source-map", str(source_map_path)],
                cwd=project_root, capture_output=True, text=True,
            )
            self.assertEqual(rejected.returncode, 1)
            rejected_report = json.loads(rejected.stdout)
            self.assertEqual(rejected_report["plant_case_audit"]["status"], "inconsistent")

    def test_case_bundle_audit_surfaces_ledger_followup_mismatch(self):
        with tempfile.TemporaryDirectory() as temporary:
            case_dir = Path(temporary)
            (case_dir / "case-one.json").write_text(json.dumps({
                "caseId": "case-one", "record": {"review": {"checks": []}},
            }))
            verified = {
                "status": "verified", "bundle": {"status": "verified"},
                "sources": {"registered": 1},
                "references": {"status": "verified"},
                "processAudit": {"status": "consistent"},
            }
            completed = subprocess.CompletedProcess([], 0, json.dumps(verified), "")
            with patch("score_shadow_reviews.subprocess.run", return_value=completed):
                report = audit_case_bundles([enrollment("case-one", followup_status="comparable")], case_dir)
        self.assertEqual(report["status"], "incomplete")
        self.assertEqual(report["ledger_followup_mismatches"], ["case-one"])

    def test_case_bundle_audit_rejects_a_drift_gate_violation(self):
        with tempfile.TemporaryDirectory() as temporary:
            case_dir = Path(temporary)
            (case_dir / "case-one.json").write_text(json.dumps({
                "caseId": "case-one",
                "record": {"review": {"checks": [{
                    "driftAudit": {"result": {"comparable": False}},
                    "outcome": {"status": "Improved"},
                }]}},
            }))
            verified = {
                "status": "verified", "bundle": {"status": "verified"},
                "sources": {"registered": 0},
                "references": {"status": "verified"},
                "processAudit": {"status": "consistent"},
            }
            completed = subprocess.CompletedProcess([], 0, json.dumps(verified), "")
            with patch("score_shadow_reviews.subprocess.run", return_value=completed):
                report = audit_case_bundles([enrollment("case-one")], case_dir)
        self.assertEqual(report["status"], "inconsistent")
        self.assertEqual(report["drift_gate_violations"], [{"case": "case-one", "check_indexes": [0]}])

    def test_withdrawn_unpaired_unresolved_and_no_followup_stay_in_denominator(self):
        enrollments = [
            enrollment("paired"),
            enrollment("withdrawn", enrollment_status="withdrawn", withdrawal_reason="reviewer unavailable",
                       withdrawn_at="2026-10-01T10:02:00Z",
                       withdrawal_data_use="include_per_protocol",
                       dispute_status="reviewer_disagreement", dispute_ref="review-17",
                       followup_status="missing", adverse_event_status="reported", adverse_review_status="pending"),
            enrollment("not_started", enrollment_status="enrolled", dispute_status="unknown", followup_status="pending",
                       adverse_event_status="unknown", adverse_review_status="pending"),
            enrollment("declined", enrollment_status="not_enrolled", enrolled_at="", followup_status="not_applicable"),
            enrollment("screened_out", eligibility="ineligible", enrollment_status="not_enrolled",
                       enrolled_at="",
                       followup_status="not_applicable"),
        ]
        rows = [
            exposure("paired", "unaided", "reviewer-a", 120, "useful"),
            exposure("paired", "assisted", "reviewer-b", 90, "appropriate abstention"),
            exposure("withdrawn", "unaided", "reviewer-c", 60, "unresolved"),
        ]
        result = score(rows, enrollments)
        self.assertEqual(result["screened"], 5)
        self.assertEqual(result["eligible_screened"], 4)
        self.assertEqual(result["enrolled_eligible_denominator"], 3)
        self.assertEqual(result["enrollment_status"]["not_enrolled"], 1)
        self.assertEqual(result["paired"], 1)
        self.assertEqual(result["unpaired_case_ids"], ["not_started", "withdrawn"])
        self.assertEqual(result["cases_without_exposures"], ["not_started"])
        self.assertEqual(result["paired_active_first_check_seconds_difference_unaided_minus_assisted"], [30])
        self.assertEqual(result["judgments_by_arm"]["unaided"]["unresolved"], 1)
        self.assertEqual(result["followup_status"]["missing"], 1)
        self.assertEqual(result["adverse_event_status"]["reported"], 1)
        self.assertEqual(result["dispute_status"]["reviewer_disagreement"], 1)
        self.assertEqual(result["dispute_status"]["unknown"], 1)
        self.assertEqual(result["dispute_status"]["none"], 1)
        self.assertEqual(result["dispute_references"], ["review-17"])

    def test_enrollment_and_exposure_denominators_are_validated(self):
        with self.assertRaisesRegex(ValueError, "Duplicate enrollment case ID"):
            score([], [enrollment("same"), enrollment("same")])
        with self.assertRaisesRegex(ValueError, "missing from the enrollment ledger"):
            score([exposure("unknown", "unaided", "reviewer", 60)], [])
        with self.assertRaisesRegex(ValueError, "both blinded arms"):
            score([exposure("done", "unaided", "reviewer", 60)], [enrollment("done")])
        with self.assertRaisesRegex(ValueError, "eligibility is not eligible"):
            score([], [enrollment("uncertain", eligibility="uncertain", enrollment_status="enrolled")])

    def test_exposure_cannot_precede_screening_or_enrollment(self):
        case = enrollment("case", enrolled_at="2026-10-01T10:01:00Z")
        with self.assertRaisesRegex(ValueError, "started before case enrollment"):
            score([exposure("case", "unaided", "reviewer", 60)], [case])
        case["enrolled_at"] = "2026-10-01T09:58:00Z"
        with self.assertRaisesRegex(ValueError, "enrolled_at cannot precede screened_at"):
            score([], [case])

    def test_adjudication_is_independent_and_consistent_across_arms(self):
        rows = [exposure("case", "unaided", "reviewer-a", 60),
                exposure("case", "assisted", "reviewer-b", 60)]
        rows[0]["adjudicator"] = "reviewer-a"
        with self.assertRaisesRegex(ValueError, "must be independent"):
            score(rows, [enrollment("case")])
        rows[0]["adjudicator"] = "blind-a"
        rows[1]["adjudicator"] = "blind-b"
        with self.assertRaisesRegex(ValueError, "one blinded adjudicator"):
            score(rows, [enrollment("case")])

    def test_templates_include_the_complete_ledger_contract(self):
        self.assertIn("unit", ENROLLMENT_FIELDS)
        self.assertIn("event_shift", ENROLLMENT_FIELDS)
        self.assertIn("reviewer_shift", FIELDS)
        self.assertIn("withdrawal_reason", ENROLLMENT_FIELDS)
        self.assertIn("withdrawal_data_use", ENROLLMENT_FIELDS)
        self.assertIn("enrolled_at", ENROLLMENT_FIELDS)
        self.assertIn("withdrawn_at", ENROLLMENT_FIELDS)
        self.assertIn("followup_status", ENROLLMENT_FIELDS)
        self.assertIn("adverse_event_status", ENROLLMENT_FIELDS)
        self.assertIn("dispute_status", ENROLLMENT_FIELDS)
        self.assertIn("dispute_ref", ENROLLMENT_FIELDS)
        self.assertIn("elapsed_seconds", FIELDS)
        self.assertIn("active_seconds", FIELDS)
        self.assertIn("misdirected", JUDGMENTS)
        self.assertEqual(SOURCE_MAP_FIELDS, ["case", "source_id", "path"])

    def test_strata_report_full_denominators_by_unit_shift_and_pair(self):
        enrollments = [
            enrollment("first-day"),
            enrollment("first-night", event_shift="night", enrollment_status="enrolled", followup_status="pending"),
            enrollment("second-day", unit="unit-2", enrollment_status="withdrawn", withdrawal_reason="reviewer unavailable",
                       withdrawn_at="2026-10-01T10:02:00Z",
                       withdrawal_data_use="include_per_protocol",
                       followup_status="missing", adverse_review_status="misdirection"),
            enrollment("second-night-review", unit="unit-2", event_shift="night", enrollment_status="abandoned",
                       followup_status="pending"),
            enrollment("second-night-out", unit="unit-2", event_shift="night", eligibility="ineligible",
                       enrollment_status="not_enrolled", enrolled_at="", followup_status="not_applicable"),
        ]
        rows = [
            exposure("first-day", "unaided", "reviewer-a", 120),
            exposure("first-day", "assisted", "reviewer-b", 90, reviewer_shift="night"),
            exposure("second-day", "unaided", "reviewer-c", 60, judgment="unresolved", reviewer_shift="night"),
            exposure("second-night-review", "assisted", "reviewer-d", 60, judgment="misdirected", reviewer_shift="night"),
        ]
        result = score(rows, enrollments)
        self.assertEqual(result["misdirected_exposures_by_arm"], {"unaided": 0, "assisted": 1})
        second_unit = result["strata"]["by_unit"]["unit-2"]
        self.assertEqual(second_unit["screened"], 3)
        self.assertEqual(second_unit["eligibility"]["ineligible"], 1)
        self.assertEqual(second_unit["enrolled_eligible_denominator"], 2)
        self.assertEqual(second_unit["exposed_case_count"], 2)
        self.assertEqual(second_unit["adjudicated_exposures_by_arm"], {"unaided": 1, "assisted": 1})
        self.assertEqual(list(second_unit["adjudicated_exposures_by_arm"]), ["unaided", "assisted"])
        self.assertEqual(second_unit["judgments_by_arm"]["unaided"]["unresolved"], 1)
        self.assertEqual(second_unit["misdirected_exposures_by_arm"]["assisted"], 1)
        self.assertEqual(second_unit["adverse_review_status"]["misdirection"], 1)
        night = result["strata"]["by_event_shift"]["night"]
        self.assertEqual(night["screened"], 3)
        self.assertEqual(night["eligibility"]["ineligible"], 1)
        self.assertEqual(night["misdirected_exposures_by_arm"]["assisted"], 1)
        pair_stratum = next(row for row in result["strata"]["by_unit_and_event_shift"]
                            if row["unit"] == "unit-2" and row["event_shift"] == "day")
        self.assertEqual(pair_stratum["enrolled_eligible_denominator"], 1)
        self.assertEqual(pair_stratum["unpaired_case_ids"], ["second-day"])
        reviewer_night = result["strata"]["by_reviewer_shift"]["night"]
        self.assertEqual(reviewer_night["exposed_case_count"], 3)
        self.assertEqual(reviewer_night["adjudicated_exposures_by_arm"], {"unaided": 1, "assisted": 2})
        self.assertEqual(reviewer_night["misdirected_exposures_by_arm"], {"unaided": 0, "assisted": 1})
        unit_night = next(row for row in result["strata"]["by_unit_and_reviewer_shift"]
                          if row["unit"] == "unit-2" and row["reviewer_shift"] == "night")
        self.assertEqual(unit_night["judgments_by_arm"]["unaided"]["unresolved"], 1)
        self.assertEqual(unit_night["misdirected_exposures_by_arm"]["assisted"], 1)

    def test_missing_shift_or_unit_must_be_recorded_explicitly(self):
        with self.assertRaisesRegex(ValueError, "explicit unit and event-shift"):
            score([], [enrollment("missing-unit", unit="")])
        with self.assertRaisesRegex(ValueError, "explicit unit and event-shift"):
            score([], [enrollment("missing-event-shift", event_shift="")])
        with self.assertRaisesRegex(ValueError, "reviewer shift"):
            score([exposure("case", "unaided", "reviewer", 60, reviewer_shift="")], [enrollment("case")])

    def test_paused_review_uses_active_time_and_validates_elapsed_time(self):
        rows = [exposure("case", "unaided", "reviewer-a", 60, elapsed_seconds=90),
                exposure("case", "assisted", "reviewer-b", 45, elapsed_seconds=75)]
        result = score(rows, [enrollment("case")])
        self.assertEqual(result["paired_active_first_check_seconds_difference_unaided_minus_assisted"], [15])
        rows[0]["active_seconds"] = "91"
        with self.assertRaisesRegex(ValueError, "cannot exceed elapsed_seconds"):
            score(rows, [enrollment("case")])

    def test_dispute_reference_cannot_be_marked_as_no_dispute(self):
        row = enrollment("case", dispute_ref="orphan-reference")
        with self.assertRaisesRegex(ValueError, "dispute reference but dispute status is none"):
            score([], [row])

    def test_withdrawn_exposure_data_requires_an_explicit_use_rule(self):
        withdrawn = enrollment("withdrawn", enrollment_status="withdrawn", withdrawal_reason="participant request",
                               withdrawn_at="2026-10-01T10:02:00Z")
        with self.assertRaisesRegex(ValueError, "explicit withdrawal data-use disposition"):
            score([], [withdrawn])
        withdrawn["withdrawal_data_use"] = "exclude"
        with self.assertRaisesRegex(ValueError, "withdrawn data excluded"):
            score([exposure("withdrawn", "unaided", "reviewer", 60)], [withdrawn])
        withdrawn["withdrawal_data_use"] = "include_per_protocol"
        result = score([], [withdrawn])
        self.assertEqual(result["withdrawal_data_use"]["include_per_protocol"], 1)
        self.assertEqual(result["enrolled_eligible_denominator"], 1)

    def test_exposure_cannot_continue_after_withdrawal(self):
        withdrawn = enrollment("withdrawn", enrollment_status="withdrawn", withdrawal_reason="request",
                               withdrawn_at="2026-10-01T10:00:30Z", withdrawal_data_use="include_per_protocol")
        with self.assertRaisesRegex(ValueError, "submitted after case withdrawal"):
            score([exposure("withdrawn", "unaided", "reviewer", 60)], [withdrawn])


if __name__ == "__main__":
    unittest.main()
