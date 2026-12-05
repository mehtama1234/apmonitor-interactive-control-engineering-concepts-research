import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from audit_postfreeze_replays import pair_by_identity, read_pinned_json


class FrozenReplayAuditTests(unittest.TestCase):
    def test_pairing_uses_case_identity_not_row_position(self):
        frozen = [
            {"id": "F001", "sha256": "a"},
            {"id": "F002", "sha256": "b"},
        ]
        current = [
            {"id": "F002", "sha256": "b", "check": "new-2"},
            {"id": "F001", "sha256": "a", "check": "new-1"},
        ]
        pairs = pair_by_identity(frozen, current, lambda row: (row["id"], row["sha256"]), "fixture")
        self.assertEqual([new["check"] for _, new in pairs], ["new-1", "new-2"])

    def test_pairing_rejects_duplicate_or_changed_case_identity(self):
        identity = lambda row: (row["id"], row["sha256"])
        with self.assertRaisesRegex(ValueError, "Duplicate fixture identity"):
            pair_by_identity([{"id": "F001", "sha256": "a"}] * 2,
                [{"id": "F001", "sha256": "a"}] * 2, identity, "fixture")
        with self.assertRaisesRegex(ValueError, "case identities changed"):
            pair_by_identity([{"id": "F001", "sha256": "a"}],
                [{"id": "F001", "sha256": "changed"}], identity, "fixture")

    def test_frozen_prediction_digest_is_enforced(self):
        raw = json.dumps([{"id": "F001"}]).encode()
        expected = hashlib.sha256(raw).hexdigest()
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "predictions.json"
            path.write_bytes(raw)
            rows, actual = read_pinned_json(path, expected)
            self.assertEqual(rows, [{"id": "F001"}])
            self.assertEqual(actual, expected)
            path.write_bytes(raw + b" ")
            with self.assertRaisesRegex(ValueError, "artifact changed"):
                read_pinned_json(path, expected)


if __name__ == "__main__":
    unittest.main()
