import csv
import io
from contextlib import redirect_stdout
from unittest import TestCase

from score_shadow_reviews import FIELDS, score


class ShadowScoringTest(TestCase):
    def rows(self, data):
        return list(csv.DictReader(io.StringIO(data), fieldnames=FIELDS))

    def test_only_defensible_pairs_contribute_time_and_all_judgments_count(self):
        data = ("a,r1,unaided,70,useful,note1\na,r2,assisted,50,appropriate abstention,note2\n"
                "b,r1,assisted,20,unsupported,note3\nb,r2,unaided,80,useful,note4\n"
                "c,r3,assisted,10,unresolved,note5\n")
        output = io.StringIO()
        with redirect_stdout(output):
            score(self.rows(data))
        self.assertIn("Enrolled cases: 3; paired: 2; pairs with two defensible checks: 1", output.getvalue())
        self.assertIn("'unsupported': 1", output.getvalue())
        self.assertTrue(output.getvalue().strip().endswith(": 20"))

    def test_repeated_exposures_and_duplicate_arms_are_rejected(self):
        for duplicate in ("a,r1,assisted,1,useful,n", "a,r2,unaided,1,useful,n"):
            with self.assertRaises(ValueError):
                score(self.rows("a,r1,unaided,1,useful,n\n" + duplicate))

    def test_no_human_reviews_gives_no_timing_estimate(self):
        output = io.StringIO()
        with redirect_stdout(output):
            score([])
        self.assertIn("Enrolled cases: 0", output.getvalue())
        self.assertTrue(output.getvalue().strip().endswith("unavailable"))
