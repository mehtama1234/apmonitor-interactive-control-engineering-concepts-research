import unittest
import hashlib
import tempfile
from pathlib import Path

from score_sparse_trial import read_pinned, score


def prediction(case_id="chemicals-001"):
    return {"id": case_id, "baseline": "Check the setpoint command first.",
            "candidate": "Check the setpoint command first."}


def label(case_id="chemicals-001", **changes):
    row = {"id": case_id, "asset": "1LC_C1", "condition": "setpoint",
           "certainty": "reported", "annotation": "step", "overlap": ""}
    return {**row, **changes}


class SparseTrialDenominatorTests(unittest.TestCase):
    def test_score_labels_benchmark_gate_scope_without_claiming_site_validation(self):
        _, result = score([prediction()], [label()])
        self.assertFalse(result["public_benchmark_gates_pass"])
        self.assertIn("not prospective site validation", result["assessment_scope"])

    def test_frozen_predictions_and_labels_are_hash_checked(self):
        raw = b"frozen"
        expected = hashlib.sha256(raw).hexdigest()
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "input.csv"
            path.write_bytes(raw)
            self.assertEqual(read_pinned(path, expected), (raw, expected))
            path.write_bytes(raw + b" changed")
            with self.assertRaisesRegex(ValueError, "Frozen scoring input changed"):
                read_pinned(path, expected)

    def test_duplicate_label_ids_are_not_silently_overwritten(self):
        with self.assertRaisesRegex(ValueError, "Duplicate label case IDs"):
            score([prediction()], [label(), label()])

    def test_duplicate_prediction_ids_are_rejected(self):
        with self.assertRaisesRegex(ValueError, "Duplicate prediction case IDs"):
            score([prediction(), prediction()], [label()])

    def test_missing_or_extra_labels_are_reported(self):
        with self.assertRaisesRegex(ValueError, "denominator mismatch"):
            score([prediction("chemicals-001"), prediction("chemicals-002")], [label()])
        with self.assertRaisesRegex(ValueError, "denominator mismatch"):
            score([prediction()], [label(), label("pulpPapers-001")])

    def test_missing_condition_is_not_accepted_as_a_label(self):
        with self.assertRaisesRegex(ValueError, "supported condition"):
            score([prediction()], [label(condition="")])


if __name__ == "__main__":
    unittest.main()
