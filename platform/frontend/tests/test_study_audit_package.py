import csv
import json
import re
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

from freeze_shadow_protocol import preflight
from score_shadow_reviews import ENROLLMENT_FIELDS, FIELDS


ROOT = Path(__file__).resolve().parents[1]
PACKAGE_TOOL = ROOT / "tools/study-audit-package.py"
TEMPLATE = ROOT / "tests/benchmarks/shadow-review-preregistration-template.md"
SCORER = ROOT / "tests/score_shadow_reviews.py"


class StudyAuditPackageTests(unittest.TestCase):
    def test_enrolled_exposure_replays_through_case_mapping_source_and_outcome_audits(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            protocol = directory / "protocol.md"
            content = TEMPLATE.read_text(encoding="utf-8").replace("[ ]", "[x]")
            content = re.sub(r"\[(?![ xX]\])([^\]\n]+)\](?!\()", "reviewed site value", content)
            protocol.write_text(content, encoding="utf-8")
            freeze = preflight(protocol, TEMPLATE, SCORER)
            freeze["frozen_at_utc"] = "2026-10-01T09:00:00+00:00"
            freeze_path = directory / "protocol-freeze.json"
            freeze_path.write_text(json.dumps(freeze), encoding="utf-8")

            source = directory / "synthetic.csv"
            source.write_text(
                "timestamp,loop,pv,sp,op,mode\n"
                "2026-10-01T09:01:00Z,loop-1,10,10,20,AUTO\n"
                "2026-10-01T09:02:00Z,loop-1,11,10,21,AUTO\n",
                encoding="utf-8",
            )
            case_dir = directory / "cases"
            case_dir.mkdir()
            bundle_path = case_dir / "case.json"
            generator = ROOT / "tests/fixtures/make-study-audit-case.mjs"
            generated = subprocess.run(["node", "--experimental-strip-types", str(generator), str(source), str(bundle_path)],
                                       cwd=ROOT.parents[1], capture_output=True, text=True)
            self.assertEqual(generated.returncode, 0, generated.stderr)
            case = json.loads(generated.stdout)

            study_case_dir = directory / "study-cases"
            study_case_dir.mkdir()
            envelope_path = study_case_dir / "paired.json"
            empty_envelope_path = directory / "empty-envelope.json"
            assisted_empty_envelope_path = directory / "empty-assisted-envelope.json"
            blinded_dir = directory / "blinded-cases"
            blinded_dir.mkdir()
            paired = subprocess.run(["node", "--experimental-strip-types",
                                     str(ROOT / "tests/fixtures/make-paired-study-envelope.mjs"),
                                     str(bundle_path), str(envelope_path), str(empty_envelope_path),
                                     str(blinded_dir / "case.json"), str(assisted_empty_envelope_path)], cwd=ROOT.parents[1],
                                    capture_output=True, text=True)
            self.assertEqual(paired.returncode, 0, paired.stderr)
            envelope = json.loads(envelope_path.read_text(encoding="utf-8"))

            enrollment = directory / "enrollment.csv"
            enrollment_row = {
                "case": case["caseId"], "unit": "unit-a", "event_shift": "day",
                "screened_at": "2026-10-01T09:01:00Z", "enrolled_at": "2026-10-01T09:02:00Z",
                "eligibility": "eligible", "enrollment_status": "enrolled", "withdrawal_reason": "",
                "withdrawn_at": "", "withdrawal_data_use": "not_applicable", "dispute_status": "none",
                "dispute_ref": "", "followup_status": "pending", "adverse_event_status": "none",
                "adverse_review_status": "no_issue",
            }
            with enrollment.open("w", newline="", encoding="utf-8") as stream:
                writer = csv.DictWriter(stream, fieldnames=ENROLLMENT_FIELDS)
                writer.writeheader()
                writer.writerow(enrollment_row)
            exposures = directory / "exposures.csv"
            raw_exposures = subprocess.run(["node", "--experimental-strip-types",
                str(ROOT / "tools/shadow-study-case.mjs"), "exposures", str(envelope_path),
                str(blinded_dir / "case.json")], cwd=ROOT, capture_output=True, text=True)
            self.assertEqual(raw_exposures.returncode, 0, raw_exposures.stderr)
            generated_rows = list(csv.DictReader(raw_exposures.stdout.splitlines()))
            self.assertEqual(len(generated_rows), 2)
            self.assertIn("first check: ", generated_rows[0]["evidence_ref"])
            with exposures.open("w", newline="", encoding="utf-8") as stream:
                writer = csv.DictWriter(stream, fieldnames=FIELDS)
                writer.writeheader()
                for row in generated_rows:
                    row["judgment"] = "useful" if row["arm"] == "unaided" else "appropriate abstention"
                    row["adjudicator"] = "blinded-adjudicator"
                    writer.writerow(row)
            source_map = directory / "source-map.csv"
            with source_map.open("w", newline="", encoding="utf-8") as stream:
                writer = csv.writer(stream)
                writer.writerow(["case", "source_id", "path"])
                writer.writerow([case["caseId"], "baseline", source.name])
            archive = directory / "study-audit.zip"
            command = [sys.executable, str(PACKAGE_TOOL), "pack", str(exposures), "--enrollment", str(enrollment),
                       "--case-bundles", str(case_dir), "--protocol", str(protocol), "--protocol-freeze", str(freeze_path),
                       "--source-map", str(source_map), "--study-cases", str(study_case_dir),
                       "--blinded-cases", str(blinded_dir), "--output", str(archive)]
            packed = subprocess.run(command, cwd=ROOT.parents[1], capture_output=True, text=True)
            self.assertEqual(packed.returncode, 0, packed.stderr or packed.stdout)

            verified = subprocess.run([sys.executable, str(PACKAGE_TOOL), "verify", str(archive)],
                                      cwd=ROOT.parents[1], capture_output=True, text=True)
            self.assertEqual(verified.returncode, 0, verified.stderr or verified.stdout)
            report = json.loads(verified.stdout)
            self.assertEqual(report["status"], "consistent")
            self.assertEqual(report["scoring"]["paired"], 1)
            self.assertEqual(report["paired_session_audit"]["session_count"], 2)
            self.assertEqual(report["paired_session_audit"]["exposure_rows_bound"], 2)
            self.assertEqual(report["paired_session_audit"]["blinded_bundle_count"], 1)
            self.assertEqual(report["scoring"]["pairs_with_two_defensible_checks"], 1)
            case_audit = report["plant_case_audit"]
            self.assertTrue(case_audit["all_registered_source_bytes_verified"])
            self.assertEqual(case_audit["exposure_basis_versions"]["paired_session_v1"], 2)
            self.assertEqual(case_audit["cases"][0]["source_bytes"], "verified")
            self.assertFalse(report["approval_authenticated"])

    def test_frozen_empty_cohort_packages_and_replays_complete_screening_denominator(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            protocol = directory / "protocol.md"
            content = TEMPLATE.read_text(encoding="utf-8").replace("[ ]", "[x]")
            content = re.sub(r"\[(?![ xX]\])([^\]\n]+)\](?!\()", "reviewed site value", content)
            protocol.write_text(content, encoding="utf-8")
            freeze = preflight(protocol, TEMPLATE, SCORER)
            freeze["frozen_at_utc"] = "2026-10-01T09:00:00+00:00"
            freeze_path = directory / "protocol-freeze.json"
            freeze_path.write_text(json.dumps(freeze), encoding="utf-8")

            exposures = directory / "exposures.csv"
            with exposures.open("w", newline="", encoding="utf-8") as stream:
                csv.writer(stream).writerow(FIELDS)
            enrollment = directory / "enrollment.csv"
            row = {
                "case": "screened-ineligible", "unit": "unit-a", "event_shift": "unknown",
                "screened_at": "2026-10-01T10:00:00Z", "enrolled_at": "", "eligibility": "ineligible",
                "enrollment_status": "not_enrolled", "withdrawal_reason": "", "withdrawn_at": "",
                "withdrawal_data_use": "not_applicable", "dispute_status": "none", "dispute_ref": "",
                "followup_status": "not_applicable", "adverse_event_status": "none", "adverse_review_status": "no_issue",
            }
            with enrollment.open("w", newline="", encoding="utf-8") as stream:
                writer = csv.DictWriter(stream, fieldnames=ENROLLMENT_FIELDS)
                writer.writeheader()
                writer.writerow(row)
            cases = directory / "cases"
            cases.mkdir()
            archive = directory / "study-audit.zip"
            command = [sys.executable, str(PACKAGE_TOOL), "pack", str(exposures), "--enrollment", str(enrollment),
                       "--case-bundles", str(cases), "--protocol", str(protocol), "--protocol-freeze", str(freeze_path),
                       "--created-at", "2026-12-05T10:00:00Z", "--output", str(archive)]
            packed = subprocess.run(command, cwd=ROOT.parents[1], capture_output=True, text=True)
            self.assertEqual(packed.returncode, 0, packed.stderr)
            self.assertIn('"screened": 1', packed.stdout)
            self.assertIn('"enrolled": 0', packed.stdout)
            reproduced = directory / "study-audit-reproduced.zip"
            reproduced_command = command.copy()
            reproduced_command[reproduced_command.index(str(archive))] = str(reproduced)
            second_pack = subprocess.run(reproduced_command, cwd=ROOT.parents[1], capture_output=True, text=True)
            self.assertEqual(second_pack.returncode, 0, second_pack.stderr)
            self.assertEqual(archive.read_bytes(), reproduced.read_bytes())
            with zipfile.ZipFile(archive) as zipped:
                self.assertTrue(all(item.date_time == (2026, 12, 5, 10, 0, 0) for item in zipped.infolist()))
                manifest = json.loads(zipped.read("manifest.json"))
            self.assertEqual(manifest["created_at_utc"], "2026-12-05T10:00:00+00:00")

            verified = subprocess.run([sys.executable, str(PACKAGE_TOOL), "verify", str(archive)],
                                      cwd=ROOT.parents[1], capture_output=True, text=True)
            self.assertEqual(verified.returncode, 0, verified.stderr or verified.stdout)
            report = json.loads(verified.stdout)
            self.assertEqual(report["status"], "consistent")
            self.assertEqual(report["plant_case_audit"]["case_bundle_count"], 0)
            self.assertEqual(report["enrolled"], 0)
            self.assertFalse(report["approval_authenticated"])

    def test_tampered_study_archive_is_rejected_before_scoring(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            protocol = directory / "protocol.md"
            content = TEMPLATE.read_text(encoding="utf-8").replace("[ ]", "[x]")
            content = re.sub(r"\[(?![ xX]\])([^\]\n]+)\](?!\()", "reviewed site value", content)
            protocol.write_text(content, encoding="utf-8")
            freeze = preflight(protocol, TEMPLATE, SCORER)
            freeze["frozen_at_utc"] = "2026-10-01T09:00:00+00:00"
            freeze_path = directory / "protocol-freeze.json"
            freeze_path.write_text(json.dumps(freeze), encoding="utf-8")
            exposures, enrollment = directory / "exposures.csv", directory / "enrollment.csv"
            exposures.write_text(",".join(FIELDS) + "\n", encoding="utf-8")
            enrollment.write_text(",".join(ENROLLMENT_FIELDS) + "\n", encoding="utf-8")
            cases = directory / "cases"
            cases.mkdir()
            archive, tampered = directory / "study.zip", directory / "study-tampered.zip"
            command = [sys.executable, str(PACKAGE_TOOL), "pack", str(exposures), "--enrollment", str(enrollment),
                       "--case-bundles", str(cases), "--protocol", str(protocol), "--protocol-freeze", str(freeze_path),
                       "--output", str(archive)]
            packed = subprocess.run(command, cwd=ROOT.parents[1], capture_output=True, text=True)
            self.assertEqual(packed.returncode, 0, packed.stderr)
            with zipfile.ZipFile(archive) as source, zipfile.ZipFile(tampered, "w", zipfile.ZIP_DEFLATED) as output:
                for item in source.infolist():
                    contents = source.read(item.filename)
                    if item.filename == "study/enrollment.csv":
                        contents += b"tampered"
                    output.writestr(item.filename, contents)
            rejected = subprocess.run([sys.executable, str(PACKAGE_TOOL), "verify", str(tampered)],
                                      cwd=ROOT.parents[1], capture_output=True, text=True)
            self.assertEqual(rejected.returncode, 1)
            self.assertIn("Manifest hash or size mismatch", rejected.stderr)


if __name__ == "__main__":
    unittest.main()
