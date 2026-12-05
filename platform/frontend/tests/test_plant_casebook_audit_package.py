import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[3]
FRONTEND = ROOT / "platform/frontend"
CASEBOOK_TOOL = FRONTEND / "tools/plant-casebook-package.py"
SINGLE_AUDIT_TOOL = FRONTEND / "tools/plant-case-audit-package.py"
AUDIT_TOOL = FRONTEND / "tools/plant-casebook-audit-package.py"
FIXTURE = FRONTEND / "tests/fixtures/make-casebook-audit-fixtures.mjs"


class PlantCasebookAuditPackageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.directory = Path(self.temp.name)
        self.fixtures = self.directory / "fixtures"
        generated = subprocess.run(["node", "--experimental-strip-types", str(FIXTURE), str(self.fixtures)],
                                   cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(generated.returncode, 0, generated.stderr)
        self.casebook = self.directory / "shift.zip"
        packed = subprocess.run([sys.executable, str(CASEBOOK_TOOL), "pack",
                                 "--case", str(self.fixtures / "case-a.json"),
                                 "--case", str(self.fixtures / "case-b.json"),
                                 "--history", str(self.fixtures / "case-a-history.json"),
                                 "--output", str(self.casebook)], cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(packed.returncode, 0, packed.stderr)

    def tearDown(self):
        self.temp.cleanup()

    def run_tool(self, *args):
        return subprocess.run([sys.executable, str(AUDIT_TOOL), *map(str, args)], cwd=ROOT,
                              capture_output=True, text=True)

    def mappings(self):
        csv = self.fixtures / "historian.csv"
        return [
            f"case-audit-a:1:baseline={csv}",
            f"case-audit-a:2:baseline={csv}",
            f"case-audit-b:baseline={csv}",
        ]

    def test_packages_casebook_with_explicit_sources_and_reaudits_all_revisions_offline(self):
        package = self.directory / "shift-audit.zip"
        packed = self.run_tool("pack", self.casebook, *sum((["--source", value] for value in self.mappings()), []),
                               "--output", package)
        self.assertEqual(packed.returncode, 0, packed.stderr)
        created = json.loads(packed.stdout)
        self.assertEqual((created["caseCount"], created["sourceCount"]), (2, 3))
        verified = self.run_tool("verify", package)
        self.assertIn(verified.returncode, (0, 2), verified.stderr)
        report = json.loads(verified.stdout)
        self.assertEqual(report["caseCount"], 2)
        self.assertEqual(report["sourceCount"], 3)
        case_a = next(case for case in report["verification"]["cases"] if case["caseId"] == "case-audit-a")
        self.assertEqual(case_a["verification"]["bundle"]["sources"]["verified"], 1)
        revisions = case_a["verification"]["history"]["revisions"]
        self.assertEqual([revision["audit"]["sources"]["verified"] for revision in revisions], [1, 1])
        with zipfile.ZipFile(package) as archive:
            manifest = json.loads(archive.read("manifest.json"))
            self.assertEqual(manifest["schema"], "control-os.plant-casebook-audit-package.v2")
            self.assertEqual(manifest["auditEngine"]["schema"], "control-os.audit-engine.v1")
            self.assertTrue(manifest["auditEngine"]["zlibVersion"])
            self.assertTrue(manifest["auditEngine"]["zlibRuntimeVersion"])
            self.assertIn("platform/frontend/src/lib/plantCase.ts",
                          [entry["path"] for entry in manifest["auditEngine"]["files"]])
            self.assertEqual(len(manifest["sources"]), 3)
            self.assertEqual(len({source["packagePath"] for source in manifest["sources"]}), 1)
            self.assertEqual(len([name for name in archive.namelist() if name.endswith(".csv")]), 1)

    def test_fixed_creation_time_reproduces_identical_archive_bytes(self):
        timestamp = "2026-12-05T12:34:56Z"
        mappings = sum((["--source", value] for value in self.mappings()), [])
        first = self.directory / "reproducible-a.zip"
        second = self.directory / "reproducible-b.zip"
        for output in (first, second):
            packed = self.run_tool("pack", self.casebook, *mappings, "--created-at", timestamp,
                                   "--output", output)
            self.assertEqual(packed.returncode, 0, packed.stderr)
        self.assertEqual(first.read_bytes(), second.read_bytes())
        with zipfile.ZipFile(first) as archive:
            self.assertTrue(all(item.date_time == (2026, 12, 5, 12, 34, 56) for item in archive.infolist()))
            manifest = json.loads(archive.read("manifest.json"))
        self.assertEqual(manifest["createdAt"], timestamp)
        verified = self.run_tool("verify", first)
        self.assertIn(verified.returncode, (0, 2), verified.stderr)

        invalid = self.run_tool("pack", self.casebook, "--created-at", "2026-12-05T12:34:56-05:00",
                                "--output", self.directory / "non-utc.zip")
        self.assertEqual(invalid.returncode, 1)
        self.assertIn("exact UTC timestamp", invalid.stderr)

    def test_requires_explicit_correct_sources_and_rejects_tampering(self):
        wrong = self.fixtures / "wrong.csv"
        wrong.write_text("timestamp,pv,sp\n2026-12-01T10:00:00Z,1,1\n", encoding="utf-8")
        failed = self.run_tool("pack", self.casebook, "--source", f"case-audit-a:1:baseline={wrong}",
                               "--output", self.directory / "invalid.zip")
        self.assertEqual(failed.returncode, 1)
        self.assertIn("do not match", failed.stderr)

        package = self.directory / "shift-audit.zip"
        self.assertEqual(self.run_tool("pack", self.casebook, *sum((["--source", value] for value in self.mappings()), []),
                                       "--output", package).returncode, 0)
        tampered = self.directory / "tampered.zip"
        with zipfile.ZipFile(package) as source, zipfile.ZipFile(tampered, "w") as target:
            for item in source.infolist():
                data = source.read(item.filename)
                if item.filename == "sources/source-0001.csv":
                    data += b"\n"
                target.writestr(item.filename, data)
        verified = self.run_tool("verify", tampered)
        self.assertEqual(verified.returncode, 1)
        self.assertIn("hash or size mismatch", verified.stderr)

    def test_incomplete_sources_remain_explicit_and_a_rehashed_report_is_recomputed(self):
        package = self.directory / "incomplete.zip"
        packed = self.run_tool("pack", self.casebook, "--output", package)
        self.assertEqual(packed.returncode, 0, packed.stderr)
        self.assertEqual(json.loads(packed.stdout)["auditStatus"], "incomplete")
        verified = self.run_tool("verify", package)
        self.assertEqual(verified.returncode, 2, verified.stderr)
        self.assertEqual(json.loads(verified.stdout)["status"], "incomplete")

        tampered = self.directory / "report-tampered.zip"
        with zipfile.ZipFile(package) as source, zipfile.ZipFile(tampered, "w") as target:
            manifest = json.loads(source.read("manifest.json"))
            report_record = next(record for record in manifest["files"] if record["path"] == "audit-report.json")
            report_bytes = json.dumps({"schema": "edited"}).encode()
            import hashlib
            report_record["sha256"] = hashlib.sha256(report_bytes).hexdigest()
            report_record["bytes"] = len(report_bytes)
            for item in source.infolist():
                if item.filename == "manifest.json":
                    target.writestr(item.filename, json.dumps(manifest))
                elif item.filename == "audit-report.json":
                    target.writestr(item.filename, report_bytes)
                else:
                    target.writestr(item.filename, source.read(item.filename))
        rejected = self.run_tool("verify", tampered)
        self.assertEqual(rejected.returncode, 1)
        self.assertIn("Stored audit report differs", rejected.stderr)

    def test_digest_pinned_source_map_template_drives_packaging_and_rejects_stale_maps(self):
        source_map = self.directory / "review-map.csv"
        created = self.run_tool("template", self.casebook, "--output", source_map)
        self.assertEqual(created.returncode, 0, created.stderr)
        self.assertFalse(json.loads(created.stdout)["source_paths_selected"])
        import csv
        with source_map.open(newline="", encoding="utf-8") as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual(len(rows), 3)
        self.assertEqual([(row["case_id"], row["revision"], row["source_id"])
                          for row in rows], [("case-audit-a", "1", "baseline"),
                                            ("case-audit-a", "2", "baseline"),
                                            ("case-audit-b", "", "baseline")])
        self.assertTrue(all(not row["path"] and len(row["registered_sha256"]) == 64 for row in rows))
        for row in rows:
            row["path"] = "fixtures/historian.csv"
        with source_map.open("w", newline="", encoding="utf-8") as stream:
            writer = csv.DictWriter(stream, fieldnames=rows[0].keys())
            writer.writeheader()
            writer.writerows(rows)
        package = self.directory / "mapped-audit.zip"
        packed = self.run_tool("pack", self.casebook, "--source-map", source_map, "--output", package)
        self.assertEqual(packed.returncode, 0, packed.stderr)
        self.assertIn(json.loads(self.run_tool("verify", package).stdout)["status"], ("verified", "incomplete"))
        rows[0]["registered_sha256"] = "0" * 64
        with source_map.open("w", newline="", encoding="utf-8") as stream:
            writer = csv.DictWriter(stream, fieldnames=rows[0].keys())
            writer.writeheader()
            writer.writerows(rows)
        stale = self.run_tool("pack", self.casebook, "--source-map", source_map,
                              "--output", self.directory / "stale.zip")
        self.assertEqual(stale.returncode, 1)
        self.assertIn("Source map is stale", stale.stderr)

    def test_offline_verification_requires_the_recorded_audit_engine(self):
        package = self.directory / "engine-pinned.zip"
        self.assertEqual(self.run_tool("pack", self.casebook, "--output", package).returncode, 0)
        altered = self.directory / "engine-altered.zip"
        with zipfile.ZipFile(package) as source, zipfile.ZipFile(altered, "w") as target:
            for item in source.infolist():
                data = source.read(item.filename)
                if item.filename == "manifest.json":
                    manifest = json.loads(data)
                    manifest["auditEngine"]["files"][0]["sha256"] = "0" * 64
                    data = json.dumps(manifest).encode()
                target.writestr(item.filename, data)
        rejected = self.run_tool("verify", altered)
        self.assertEqual(rejected.returncode, 1)
        self.assertIn("verifier implementation differs", rejected.stderr)

    def test_offline_verification_rejects_a_different_zlib_runtime_major(self):
        package = self.directory / "zlib-pinned.zip"
        self.assertEqual(self.run_tool("pack", self.casebook, "--output", package).returncode, 0)
        altered = self.directory / "zlib-major-altered.zip"
        with zipfile.ZipFile(package) as source, zipfile.ZipFile(altered, "w") as target:
            for item in source.infolist():
                data = source.read(item.filename)
                if item.filename == "manifest.json":
                    manifest = json.loads(data)
                    manifest["auditEngine"]["zlibRuntimeVersion"] = "999.0.0"
                    data = json.dumps(manifest).encode()
                target.writestr(item.filename, data)
        rejected = self.run_tool("verify", altered)
        self.assertEqual(rejected.returncode, 1)
        self.assertIn("zlib runtime major version differs", rejected.stderr)

    def test_single_case_audit_packages_also_pin_and_enforce_the_audit_engine(self):
        package = self.directory / "single-audit.zip"
        packed = subprocess.run([sys.executable, str(SINGLE_AUDIT_TOOL), "pack",
                                 str(self.fixtures / "case-b.json"), "--output", str(package)],
                                cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(packed.returncode, 0, packed.stderr)
        with zipfile.ZipFile(package) as archive:
            manifest = json.loads(archive.read("manifest.json"))
        self.assertEqual(manifest["schema"], "control-os.plant-case-audit-package.v2")
        self.assertEqual(manifest["auditEngine"]["schema"], "control-os.audit-engine.v1")
        verified = subprocess.run([sys.executable, str(SINGLE_AUDIT_TOOL), "verify", str(package)],
                                  cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(verified.returncode, 2, verified.stderr)

        altered = self.directory / "single-audit-altered.zip"
        with zipfile.ZipFile(package) as source, zipfile.ZipFile(altered, "w") as target:
            for item in source.infolist():
                data = source.read(item.filename)
                if item.filename == "manifest.json":
                    manifest = json.loads(data)
                    manifest["auditEngine"]["files"][0]["sha256"] = "0" * 64
                    data = json.dumps(manifest).encode()
                target.writestr(item.filename, data)
        rejected = subprocess.run([sys.executable, str(SINGLE_AUDIT_TOOL), "verify", str(altered)],
                                  cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(rejected.returncode, 1)
        self.assertIn("verifier implementation differs", rejected.stderr)


if __name__ == "__main__":
    unittest.main()
