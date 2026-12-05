from unittest import TestCase
from datetime import datetime, timedelta, timezone

from score_shadow_reviews import score


class ShadowScoringTest(TestCase):
    def enrollment(self, case, status="completed"):
        return {"case": case, "unit": "unit-1", "event_shift": "day",
                "screened_at": "2026-01-01T00:00:00Z", "enrolled_at": "2026-01-01T00:00:00Z",
                "eligibility": "eligible",
                "enrollment_status": status, "withdrawal_reason": "", "withdrawn_at": "",
                "withdrawal_data_use": "not_applicable",
                "followup_status": "comparable",
                "dispute_status": "none", "dispute_ref": "",
                "adverse_event_status": "none", "adverse_review_status": "no_issue"}

    def exposure(self, case, reviewer, arm, active, elapsed, judgment="useful"):
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        submitted = (start + timedelta(seconds=elapsed)).isoformat().replace("+00:00", "Z")
        return {"case": case, "reviewer": reviewer, "reviewer_shift": "day", "arm": arm, "started_at": "2026-01-01T00:00:00Z",
                "submitted_at": submitted, "elapsed_seconds": str(elapsed),
                "active_seconds": str(active), "judgment": judgment, "evidence_ref": "evidence:1",
                "exposure_basis_sha256": "a" * 64,
                "adjudicator": "blind judge"}

    def test_only_defensible_pairs_contribute_time_and_all_judgments_count(self):
        rows = [self.exposure("a", "r1", "unaided", 70, 70),
                self.exposure("a", "r2", "assisted", 50, 50, "appropriate abstention"),
                self.exposure("b", "r1", "assisted", 20, 20, "unsupported"),
                self.exposure("b", "r2", "unaided", 80, 80)]
        result = score(rows, [self.enrollment("a"), self.enrollment("b")])
        self.assertEqual(result["enrolled_eligible_denominator"], 2)
        self.assertEqual(result["pairs_with_two_defensible_checks"], 1)
        self.assertEqual(result["paired_active_first_check_seconds_difference_unaided_minus_assisted"], [20])
        self.assertIn("not time to disposition", result["timing_measure"])
        self.assertIn("unaided is pre-recommendation", result["timing_measure"])
        self.assertIn("assisted is advice-exposed", result["timing_measure"])
        self.assertEqual(result["judgments_by_arm"]["assisted"]["unsupported"], 1)

    def test_repeated_exposures_and_duplicate_arms_are_rejected(self):
        rows = [self.exposure("a", "r1", "unaided", 1, 1), self.exposure("a", "r1", "assisted", 1, 1)]
        with self.assertRaisesRegex(ValueError, "repeats a reviewer/case exposure"):
            score(rows, [self.enrollment("a")])
        rows[1] = self.exposure("a", "r2", "unaided", 1, 1)
        with self.assertRaisesRegex(ValueError, "repeats a reviewer/case exposure or a case/arm"):
            score(rows, [self.enrollment("a")])

    def test_no_human_reviews_gives_no_timing_estimate(self):
        result = score([], [])
        self.assertEqual(result["paired"], 0)
        self.assertIsNone(result["median_paired_active_first_check_seconds_difference"])

    def test_historical_action_case_stays_enrolled_but_is_excluded_from_prospective_pairs(self):
        rows = [
            self.exposure("historical", "r1", "unaided", 70, 70),
            self.exposure("historical", "r2", "assisted", 50, 50),
            self.exposure("prospective", "r3", "unaided", 80, 80),
            self.exposure("prospective", "r4", "assisted", 40, 40),
        ]
        result = score(rows, [self.enrollment("historical"), self.enrollment("prospective")], {
            "historical": "historical_action_precedes_independent_review",
        })
        self.assertEqual(result["enrolled_eligible_denominator"], 2)
        self.assertEqual(result["submitted_exposure_count"], 4)
        self.assertEqual(result["prospective_scored_exposure_count"], 2)
        self.assertEqual(result["paired"], 1)
        self.assertEqual(result["paired_active_first_check_seconds_difference_unaided_minus_assisted"], [40])
        self.assertEqual(result["cases_without_exposures"], ["historical"])
        self.assertEqual(result["submitted_exposures_by_arm"], {"unaided": 2, "assisted": 2})
        self.assertEqual(result["submitted_judgments_by_arm"]["assisted"]["useful"], 2)
        self.assertEqual(result["prospective_excluded_exposures"], [
            {"case": "historical", "arm": "unaided", "judgment": "useful", "reason": "historical_action_precedes_independent_review"},
            {"case": "historical", "arm": "assisted", "judgment": "useful", "reason": "historical_action_precedes_independent_review"},
        ])

    def test_unpaired_and_mismatched_time_are_rejected(self):
        row = self.exposure("a", "r1", "unaided", 2, 5)
        with self.assertRaisesRegex(ValueError, "must have both blinded arms"):
            score([row], [self.enrollment("a")])
        paired = [row, self.exposure("a", "r2", "assisted", 2, 6)]
        paired[1]["elapsed_seconds"] = "2"
        with self.assertRaisesRegex(ValueError, "elapsed_seconds does not match"):
            score(paired, [self.enrollment("a")])
