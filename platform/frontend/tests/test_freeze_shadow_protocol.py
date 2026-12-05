import tempfile
import unittest
from pathlib import Path

from freeze_shadow_protocol import preflight


ROOT = Path(__file__).resolve().parent
TEMPLATE = ROOT / "benchmarks" / "shadow-review-preregistration-template.md"
ANALYSIS = ROOT / "score_shadow_reviews.py"


class ProtocolFreezeTests(unittest.TestCase):
    def test_unfilled_template_is_incomplete(self):
        with tempfile.TemporaryDirectory() as directory:
            protocol = Path(directory) / "protocol.md"
            protocol.write_text(TEMPLATE.read_text(encoding="utf-8"), encoding="utf-8")
            result = preflight(protocol, TEMPLATE, ANALYSIS)
        self.assertEqual(result["status"], "incomplete")
        self.assertFalse(result["checks"]["approval_authenticated"])
        self.assertTrue(any(item["check"] == "template_placeholders" for item in result["problems"]))

    def test_completed_protocol_returns_integrity_hashes_but_no_approval_claim(self):
        with tempfile.TemporaryDirectory() as directory:
            protocol = Path(directory) / "protocol.md"
            contents = TEMPLATE.read_text(encoding="utf-8")
            contents = contents.replace("[ ]", "[x]")
            import re
            contents = re.sub(r"\[(?![ xX]\])([^\]\n]+)\](?!\()", "site-recorded", contents)
            protocol.write_text(contents, encoding="utf-8")
            result = preflight(protocol, TEMPLATE, ANALYSIS)
        self.assertEqual(result["status"], "ready_for_human_review")
        self.assertEqual(len(result["protocol"]["sha256"]), 64)
        self.assertEqual(len(result["analysis"]["sha256"]), 64)
        self.assertEqual(result["analysis"]["components"][0]["path"],
                         "platform/frontend/tests/score_shadow_reviews.py")
        self.assertGreater(len(result["analysis"]["components"]), 13)
        component_paths = {item["path"] for item in result["analysis"]["components"]}
        self.assertIn("platform/frontend/tests/freeze_shadow_protocol.py", component_paths)
        self.assertIn("platform/frontend/tools/study-audit-package.py", component_paths)
        self.assertIn("platform/frontend/tools/reproducible_zip.py", component_paths)
        self.assertEqual(len(result["analysis"]["component_manifest_sha256"]), 64)
        scorer_path = ROOT / "score_shadow_reviews.py"
        import hashlib
        self.assertEqual(result["analysis"]["sha256"], hashlib.sha256(scorer_path.read_bytes()).hexdigest())
        self.assertFalse(result["checks"]["approval_authenticated"])
        self.assertIn("cannot authenticate", result["limits"][1])

    def test_unchecked_completion_gate_blocks_readiness(self):
        with tempfile.TemporaryDirectory() as directory:
            protocol = Path(directory) / "protocol.md"
            contents = TEMPLATE.read_text(encoding="utf-8")
            contents = contents.replace("[ ]", "[x]").replace("[x] No field-benefit", "[ ] No field-benefit")
            contents = __import__("re").sub(r"\[(?![ xX]\])([^\]\n]+)\](?!\()", "site-recorded", contents)
            protocol.write_text(contents, encoding="utf-8")
            result = preflight(protocol, TEMPLATE, ANALYSIS)
        self.assertEqual(result["status"], "incomplete")
        checklist = next(item for item in result["problems"] if item["check"] == "template_checklist")
        self.assertEqual(checklist["reason"], "all completion checks must be marked")

    def test_deleted_required_field_blocks_readiness(self):
        with tempfile.TemporaryDirectory() as directory:
            protocol = Path(directory) / "protocol.md"
            contents = TEMPLATE.read_text(encoding="utf-8").replace("[ ]", "[x]")
            contents = __import__("re").sub(r"\[(?![ xX]\])([^\]\n]+)\](?!\()", "site-recorded", contents)
            contents = "\n".join(line for line in contents.splitlines()
                                  if not line.startswith("- Misdirection acceptance criterion:"))
            protocol.write_text(contents, encoding="utf-8")
            result = preflight(protocol, TEMPLATE, ANALYSIS)
        self.assertEqual(result["status"], "incomplete")
        fields = next(item for item in result["problems"] if item["check"] == "required_fields")
        self.assertEqual(fields["missing"], ["Misdirection acceptance criterion"])


if __name__ == "__main__":
    unittest.main()
