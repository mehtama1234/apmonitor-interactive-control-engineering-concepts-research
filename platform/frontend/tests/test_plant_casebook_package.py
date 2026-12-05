import json
import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[3]
FRONTEND = ROOT / "platform/frontend"
TOOL = FRONTEND / "tools/plant-casebook-package.py"
FIXTURE = FRONTEND / "tests/fixtures/make-casebook-fixtures.mjs"


class PlantCasebookPackageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.directory = Path(self.temp.name)
        self.fixtures = self.directory / "fixtures"
        generated = subprocess.run(
            ["node", "--experimental-strip-types", str(FIXTURE), str(self.fixtures)],
            cwd=ROOT, capture_output=True, text=True,
        )
        self.assertEqual(generated.returncode, 0, generated.stderr)

    def tearDown(self):
        self.temp.cleanup()

    def run_tool(self, *args):
        return subprocess.run([sys.executable, str(TOOL), *map(str, args)], cwd=ROOT,
                              capture_output=True, text=True)

    def test_packages_multiple_cases_and_revision_history_then_safely_extracts(self):
        archive = self.directory / "casebook.zip"
        packed = self.run_tool("pack", "--case", self.fixtures / "case-a.json",
                               "--case", self.fixtures / "case-b.json",
                               "--history", self.fixtures / "case-a-history.json", "--output", archive)
        self.assertEqual(packed.returncode, 0, packed.stderr)
        self.assertEqual(json.loads(packed.stdout)["cases"], 2)
        verified = self.run_tool("verify", archive)
        self.assertEqual(verified.returncode, 0, verified.stderr)
        report = json.loads(verified.stdout)
        self.assertEqual((report["cases"], report["histories"]), (2, 1))
        self.assertFalse(report["source_bytes_included"])
        with zipfile.ZipFile(archive) as packed:
            self.assertEqual(json.loads(packed.read("casebook-manifest.json"))["schema"],
                             "control-os.plant-casebook-archive.v1")
            handoff = packed.read("SHIFT-HANDOFF.txt").decode()
        self.assertIn("Cases included: 2", handoff)
        self.assertIn("case-a", handoff)
        self.assertIn("case-b", handoff)
        extracted = self.directory / "unpacked"
        result = self.run_tool("extract", archive, "--output-dir", extracted)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue((extracted / "cases/0001.json").is_file())
        self.assertTrue((extracted / "histories/0001.json").is_file())
        self.assertEqual((extracted / "SHIFT-HANDOFF.txt").read_text(), handoff)

    def test_fixed_creation_time_reproduces_identical_casebook_bytes(self):
        timestamp = "2026-12-05T12:34:56Z"
        first, second = self.directory / "casebook-a.zip", self.directory / "casebook-b.zip"
        for output in (first, second):
            packed = self.run_tool("pack", "--case", self.fixtures / "case-a.json",
                                   "--case", self.fixtures / "case-b.json",
                                   "--history", self.fixtures / "case-a-history.json",
                                   "--created-at", timestamp, "--output", output)
            self.assertEqual(packed.returncode, 0, packed.stderr)
        self.assertEqual(first.read_bytes(), second.read_bytes())
        with zipfile.ZipFile(first) as archive:
            self.assertTrue(all(item.date_time == (2026, 12, 5, 12, 34, 56) for item in archive.infolist()))
            manifest = json.loads(archive.read("casebook-manifest.json"))
        self.assertEqual(manifest["createdAt"], timestamp)
        self.assertEqual(self.run_tool("verify", first).returncode, 0)

        invalid = self.run_tool("pack", "--case", self.fixtures / "case-a.json",
                                "--created-at", "2026-12-05T12:34:56-05:00",
                                "--output", self.directory / "non-utc.zip")
        self.assertEqual(invalid.returncode, 1)
        self.assertIn("exact UTC timestamp", invalid.stderr)

    def test_rejects_duplicate_case_ids_and_history_for_another_case(self):
        duplicate = self.run_tool("pack", "--case", self.fixtures / "case-a.json",
                                  "--case", self.fixtures / "case-a.json", "--output", self.directory / "x.zip")
        self.assertEqual(duplicate.returncode, 1)
        self.assertIn("Duplicate case ID", duplicate.stderr)
        mismatch = self.run_tool("pack", "--case", self.fixtures / "case-a-open.json",
                                 "--history", self.fixtures / "case-a-history.json",
                                 "--output", self.directory / "x.zip")
        self.assertEqual(mismatch.returncode, 1)
        self.assertIn("latest revision", mismatch.stderr)
        study = self.run_tool("pack", "--case", self.fixtures / "sealed-study-case.json",
                              "--output", self.directory / "study.zip")
        self.assertEqual(study.returncode, 1)
        self.assertIn("sealed shadow-evaluation", study.stderr.lower())

    def test_rejects_tampering_unlisted_files_and_unsafe_paths(self):
        archive = self.directory / "casebook.zip"
        self.assertEqual(self.run_tool("pack", "--case", self.fixtures / "case-a.json",
                                       "--output", archive).returncode, 0)
        tampered = self.directory / "tampered.zip"
        with zipfile.ZipFile(archive) as source, zipfile.ZipFile(tampered, "w") as target:
            for info in source.infolist():
                data = source.read(info.filename)
                if info.filename == "cases/0001.json":
                    data += b" "
                target.writestr(info.filename, data)
        self.assertEqual(self.run_tool("verify", tampered).returncode, 1)
        unsafe = self.directory / "unsafe.zip"
        with zipfile.ZipFile(archive) as source, zipfile.ZipFile(unsafe, "w") as target:
            manifest = json.loads(source.read("casebook-manifest.json"))
            manifest["entries"][0]["path"] = "../outside.json"
            target.writestr("casebook-manifest.json", json.dumps(manifest))
            target.writestr("cases/0001.json", source.read("cases/0001.json"))
        self.assertEqual(self.run_tool("verify", unsafe).returncode, 1)

    def test_recomputes_handoff_from_bundles_even_when_manifest_is_rehashed(self):
        archive = self.directory / "casebook.zip"
        self.assertEqual(self.run_tool("pack", "--case", self.fixtures / "case-a.json",
                                       "--output", archive).returncode, 0)
        modified = self.directory / "modified-handoff.zip"
        with zipfile.ZipFile(archive) as source, zipfile.ZipFile(modified, "w") as target:
            handoff = source.read("SHIFT-HANDOFF.txt") + b"Changed summary\n"
            manifest = json.loads(source.read("casebook-manifest.json"))
            manifest["handoff"]["size"] = len(handoff)
            manifest["handoff"]["sha256"] = hashlib.sha256(handoff).hexdigest()
            target.writestr("casebook-manifest.json", json.dumps(manifest))
            for info in source.infolist():
                if info.filename == "casebook-manifest.json":
                    continue
                target.writestr(info.filename, handoff if info.filename == "SHIFT-HANDOFF.txt" else source.read(info.filename))
        result = self.run_tool("verify", modified)
        self.assertEqual(result.returncode, 1)
        self.assertIn("does not match", result.stderr)

    def test_extract_refuses_to_overwrite_an_existing_directory(self):
        archive = self.directory / "casebook.zip"
        self.assertEqual(self.run_tool("pack", "--case", self.fixtures / "case-a.json",
                                       "--output", archive).returncode, 0)
        destination = self.directory / "existing"
        destination.mkdir()
        (destination / "keep.txt").write_text("keep")
        result = self.run_tool("extract", archive, "--output-dir", destination)
        self.assertEqual(result.returncode, 1)
        self.assertEqual((destination / "keep.txt").read_text(), "keep")


if __name__ == "__main__":
    unittest.main()
