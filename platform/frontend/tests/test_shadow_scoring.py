import csv
import io
from contextlib import redirect_stdout
from unittest import TestCase

from score_shadow_reviews import FIELDS, score


class ShadowScoringTest(TestCase):
    def rows(self, data):
        return list(csv.DictReader(io.StringIO(data), fieldnames=FIELDS))

    def test_only_defensible_pairs_contribute_time_and_all_judgments_count(self):
        data = ("a,r1,unaided,2026-01-01T00:00:00Z,2026-01-01T00:01:10Z,70,useful,note1,judge\n"
                "a,r2,assisted,2026-01-01T00:00:00Z,2026-01-01T00:00:50Z,50,appropriate abstention,note2,judge\n"
                "b,r1,assisted,2026-01-01T00:00:00Z,2026-01-01T00:00:20Z,20,unsupported,note3,judge\n"
                "b,r2,unaided,2026-01-01T00:00:00Z,2026-01-01T00:01:20Z,80,useful,note4,judge\n")
        output = io.StringIO()
        with redirect_stdout(output):
            score(self.rows(data))
        self.assertIn("Enrolled cases: 2; paired: 2; pairs with two defensible checks: 1", output.getvalue())
        self.assertIn("'unsupported': 1", output.getvalue())
        self.assertTrue(output.getvalue().strip().endswith(": 20"))

    def test_repeated_exposures_and_duplicate_arms_are_rejected(self):
        for duplicate in ("a,r1,assisted,1,useful,n", "a,r2,unaided,1,useful,n"):
            with self.assertRaises(ValueError):
                score(self.rows("a,r1,unaided,2026-01-01T00:00:00Z,2026-01-01T00:00:01Z,1,useful,n,j\n" + duplicate))

    def test_no_human_reviews_gives_no_timing_estimate(self):
        output = io.StringIO()
        with redirect_stdout(output):
            score([])
        self.assertIn("Enrolled cases: 0; paired: 0", output.getvalue())
        self.assertTrue(output.getvalue().strip().endswith("unavailable"))

    def test_unpaired_and_mismatched_time_are_rejected(self):
        row = "a,r1,unaided,2026-01-01T00:00:00Z,2026-01-01T00:00:05Z,2,useful,n,j"
        with self.assertRaises(ValueError):
            score(self.rows(row))
        paired = row + "\na,r2,assisted,2026-01-01T00:00:00Z,2026-01-01T00:00:06Z,2,useful,n,j"
        with self.assertRaises(ValueError):
            score(self.rows(paired))
