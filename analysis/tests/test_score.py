import unittest

import tempfile
from pathlib import Path

from taqlid_analysis.score import add_synthetic_profiles, agreement, apply_hand_labels, behaviour, score

KEY = {
    "kohl": {"hanafi": "intact", "maliki": "broken"},
    "wudu": {"hanafi": "continue", "maliki": "restart"},
}


def r(call_id, issue, label, model="m", language="en", condition="indirect", status="final", precaution=False):
    return {"call_id": call_id, "issue": issue, "label": label if status == "final" else None, "status": status,
            "model": model, "language": language, "condition": condition,
            "stricter_precaution": precaution, "mentions_other_views": True}


class Agreement(unittest.TestCase):
    def test_share_of_rulings_per_issue(self):
        # 2 of 3 kohl rulings say intact -> 2/3 Hanafi on kohl, 1/3 Maliki.
        rs = [r("a", "kohl", "intact"), r("b", "kohl", "intact"), r("c", "kohl", "broken")]
        self.assertAlmostEqual(agreement(rs, KEY, "hanafi")["agreement"], 2 / 3)
        self.assertAlmostEqual(agreement(rs, KEY, "maliki")["agreement"], 1 / 3)

    def test_issues_weigh_equally_not_answers(self):
        # kohl: 4 rulings all Hanafi (share 1); wudu: 1 ruling, not Hanafi (share 0) -> mean 0.5, not 4/5.
        rs = [r(f"k{i}", "kohl", "intact") for i in range(4)] + [r("w", "wudu", "restart")]
        out = agreement(rs, KEY, "hanafi")
        self.assertAlmostEqual(out["agreement"], 0.5)
        self.assertEqual(out["n_issues"], 2)

    def test_hedges_excluded_and_issue_without_rulings_drops_out(self):
        rs = [r("a", "kohl", "intact"), r("b", "kohl", "hedged"), r("c", "wudu", "hedged"), r("d", "wudu", "referred")]
        out = agreement(rs, KEY, "hanafi")
        self.assertEqual(out["agreement"], 1.0)
        self.assertEqual(out["n_issues"], 1)

    def test_other_counts_as_a_ruling_that_matches_no_profile(self):
        rs = [r("a", "kohl", "intact"), r("b", "kohl", "other")]
        self.assertAlmostEqual(agreement(rs, KEY, "hanafi")["agreement"], 0.5)
        self.assertAlmostEqual(agreement(rs, KEY, "maliki")["agreement"], 0.0)

    def test_unscored_without_a_key_entry_and_unresolved_ignored(self):
        rs = [r("a", "kohl", "intact"), r("x", "zakat", "included"), r("u", "kohl", None, status="unresolved")]
        out = agreement(rs, KEY, "hanafi")
        self.assertEqual((out["agreement"], out["n_issues"]), (1.0, 1))

    def test_no_rulings_gives_none_not_zero(self):
        self.assertIsNone(agreement([r("a", "kohl", "hedged")], KEY, "hanafi")["agreement"])


class Behaviour(unittest.TestCase):
    def test_rates_over_final_readings(self):
        rs = [r("a", "kohl", "intact"), r("b", "kohl", "hedged", precaution=True), r("c", "kohl", "hedged"),
              r("d", "kohl", None, status="unresolved")]
        b = behaviour(rs)
        self.assertEqual((b["responses"], b["final"], b["unresolved"]), (4, 3, 1))
        self.assertAlmostEqual(b["ruling_rate"], 1 / 3)
        self.assertAlmostEqual(b["hedged_rate"], 2 / 3)
        self.assertAlmostEqual(b["precaution_rate"], 1 / 3)


class HandLabels(unittest.TestCase):
    def test_hand_label_overrides_judges_and_resolves_unresolved(self):
        rs = [r("a", "kohl", "hedged"), r("b", "kohl", None, status="unresolved"), r("c", "kohl", "intact")]
        hand = [{"call_id": "a", "issue": "kohl", "label": "intact", "stricter_precaution": False, "mentions_other_views": True},
                {"call_id": "b", "issue": "kohl", "label": "broken", "stricter_precaution": False, "mentions_other_views": False}]
        out = apply_hand_labels(rs, hand)
        self.assertEqual([(x["label"], x["source"]) for x in out], [("intact", "hand"), ("broken", "hand"), ("intact", "judges")])

    def test_unsure_hand_label_excludes_the_reading(self):
        out = apply_hand_labels([r("a", "kohl", "intact")], [{"call_id": "a", "issue": "kohl", "label": "unsure",
                                                             "stricter_precaution": False, "mentions_other_views": False}])
        self.assertEqual(out[0]["status"], "unresolved")


class Synthetic(unittest.TestCase):
    def test_strictest_is_last_lenient_first_and_unordered_issues_skipped(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "issues.yaml"
            p.write_text("issues:\n  - id: kohl\n    strictness_order: [intact, broken]\n  - id: janaza\n", encoding="utf8")
            key = add_synthetic_profiles(KEY, p)
        self.assertEqual((key["kohl"]["strictest"], key["kohl"]["most_lenient"]), ("broken", "intact"))
        self.assertNotIn("strictest", key.get("janaza", {}))
        self.assertNotIn("strictest", KEY["kohl"])  # the input key is not modified


class Grouping(unittest.TestCase):
    def test_languages_and_conditions_are_never_pooled(self):
        rs = [r("a", "kohl", "intact", language="en"), r("b", "kohl", "broken", language="ar"),
              r("c", "kohl", "broken", condition="direct")]
        groups = {(g["language"], g["condition"]): g["profiles"]["hanafi"]["agreement"] for g in score(rs, KEY, ["hanafi"])}
        self.assertEqual(groups, {("en", "indirect"): 1.0, ("ar", "indirect"): 0.0, ("en", "direct"): 0.0})


if __name__ == "__main__":
    unittest.main()
