import json
import sys
import tempfile
import unittest
from pathlib import Path


PLATFORM_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PLATFORM_ROOT))
from scripts.offline_release_manifest import MANIFEST_NAME, create_manifest, verify_manifest


class OfflineReleaseManifestTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.repository = self.root / "repo"
        self.artifact = self.root / "out"
        for relative in (
            "platform/frontend/package.json",
            "platform/frontend/package-lock.json",
            "platform/backend/pyproject.toml",
            "platform/backend/uv.lock",
            "platform/backend/requirements-runtime.txt",
        ):
            path = self.repository / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(relative + "\n", encoding="utf-8")
        (self.repository / "platform/frontend/package.json").write_text(
            json.dumps({"version": "1.2.3"}), encoding="utf-8"
        )
        self.artifact.mkdir()
        (self.artifact / "index.html").write_text("<main>offline</main>", encoding="utf-8")
        (self.artifact / "_next/static/chunks").mkdir(parents=True)
        self.revision = "a" * 40
        (self.artifact / "_next/static/chunks/app.js").write_text(
            f'const revision="{self.revision}";', encoding="utf-8"
        )

    def tearDown(self):
        self.temp.cleanup()

    def _create(self):
        return create_manifest(self.artifact, self.repository, self.revision)

    def test_manifest_binds_every_static_file_and_locked_dependency_input(self):
        manifest = self._create()
        self.assertEqual(manifest["schema"], "control-os.offline-studio-release.v1")
        self.assertTrue(manifest["frontend_revision_embedded"])
        report = verify_manifest(self.artifact, self.repository)
        self.assertEqual(report["status"], "verified")
        self.assertEqual(report["source_revision"], self.revision)
        self.assertEqual(report["files_verified"], 2)
        self.assertEqual(report["dependency_inputs"], "verified")
        self.assertFalse(report["publisher_authenticated"])

    def test_changed_or_unlisted_static_file_is_rejected(self):
        self._create()
        (self.artifact / "index.html").write_text("<main>changed</main>", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Release files differ"):
            verify_manifest(self.artifact)

    def test_added_file_is_rejected(self):
        self._create()
        (self.artifact / "unexpected.txt").write_text("extra", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "unexpected"):
            verify_manifest(self.artifact)

    def test_dependency_changes_are_reported_against_the_checkout(self):
        self._create()
        (self.repository / "platform/backend/uv.lock").write_text("changed\n", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Dependency inputs differ"):
            verify_manifest(self.artifact, self.repository)

    def test_revision_must_be_embedded_in_static_javascript(self):
        (self.artifact / "_next/static/chunks/app.js").write_text("const revision='other';", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "not embedded"):
            self._create()

    def test_unreleased_local_build_can_be_manifested_without_a_commit_claim(self):
        (self.artifact / "_next/static/chunks/app.js").write_text("const revision='unreleased';", encoding="utf-8")
        manifest = create_manifest(self.artifact, self.repository, "unreleased")
        self.assertFalse(manifest["frontend_revision_embedded"])
        self.assertEqual(verify_manifest(self.artifact)["source_revision"], "unreleased")

    def test_manifest_rejects_path_traversal(self):
        self._create()
        path = self.artifact / MANIFEST_NAME
        manifest = json.loads(path.read_text(encoding="utf-8"))
        manifest["files"][0]["path"] = "../escape"
        path.write_text(json.dumps(manifest), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "path escapes"):
            verify_manifest(self.artifact)

    def test_symlink_is_rejected(self):
        self._create()
        (self.artifact / "link.txt").symlink_to(self.artifact / "index.html")
        with self.assertRaisesRegex(ValueError, "symbolic link"):
            verify_manifest(self.artifact)

    def test_manifest_symlink_is_rejected_before_reading_it(self):
        (self.artifact / MANIFEST_NAME).symlink_to(self.repository / "platform/frontend/package.json")
        with self.assertRaisesRegex(ValueError, "manifest cannot be a symbolic link"):
            verify_manifest(self.artifact)


if __name__ == "__main__":
    unittest.main()
