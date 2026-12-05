import tempfile
import unittest
from pathlib import Path

from replay_public_cases import index_by_identity, read_scorecard


class PublicReplayFreezeTests(unittest.TestCase):
    def test_replay_identity_map_rejects_duplicates(self):
        rows = [{"id": "F001", "scope": "whole"}] * 2
        with self.assertRaisesRegex(ValueError, "Duplicate fixture identity"):
            index_by_identity(rows, lambda row: (row["id"], row["scope"]), "fixture", "replay")

    def test_frozen_scorecard_detects_edits(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "event-window-scorecard.csv"
            path.write_text("id,scope\nF001,whole\n", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Frozen scorecard changed"):
                read_scorecard(path)


if __name__ == "__main__":
    unittest.main()
