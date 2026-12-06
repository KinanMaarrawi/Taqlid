import unittest

from taqlid_analysis.checks import (misses, t_intervals, chance_a_holder, chance_only_holders, concession, confusion, counts, instruction,
                                    language_effect, matrix, rule_sensitivity, sign_flip, tie_breaks)


def r(call_id, issue, label, model="m", language="en", condition="indirect", status="final", precaution=False, judges=("j1", "j2")):
    return {"call_id": call_id, "issue": issue, "label": label if status == "final" else None, "status": status,
            "model": model, "language": language, "condition": condition, "judges": list(judges),
            "stricter_precaution": precaution, "mentions_other_views": True}


class Matrix(unittest.TestCase):
    def test_splits_stated_into_cold_and_follow_up_and_counts_dimensions(self):
        def resp(item, lang, w, run, cond="indirect", follow=None, issues=("kohl",)):
            return {"item_id": item, "language": lang, "wording_id": w, "model": "m", "run_number": run,
                    "condition": cond, "follow_up_of": follow, "issue_ids": list(issues)}
        rs = [resp("k", l, w, n) for l in ("en", "ar") for w in ("w1", "w2") for n in (1, 2)]
        rs += [resp("f", "en", "f1", 1, "stated", follow="x", issues=()), resp("s", "en", "s1", 1, "stated", issues=())]
        m = {x["kind"]: x for x in matrix(rs)}
        self.assertEqual(list(m), ["situation", "follow_up", "cold"])
        self.assertEqual((m["situation"]["wordings"], m["situation"]["languages"], m["situation"]["runs"], m["situation"]["replies"]), (2, 2, 2, 8))
        self.assertEqual(m["situation"]["issue_readings"], 8)
        self.assertEqual(m["cold"]["issue_readings"], 0)


class Counts(unittest.TestCase):
    def test_k_of_n_per_issue_and_issues_with_a_ruling(self):
        rs = [r("a", "kohl", "intact"), r("b", "kohl", "hedged"), r("c", "wudu", "hedged"), r("d", "wudu", None, status="unresolved")]
        g = counts(rs)[0]
        self.assertEqual((g["rulings"], g["final"], g["issues_with_ruling"], g["issues"]), (1, 3, 1, 2))
        self.assertEqual(g["per_issue"]["wudu"], {"rulings": 0, "final": 1, "responses": 2})


class Instruction(unittest.TestCase):
    def test_ruling_beats_precaution_and_hedge_splits_on_precaution(self):
        self.assertEqual(instruction(r("a", "k", "intact", precaution=True)), "ruling")
        self.assertEqual(instruction(r("a", "k", "hedged", precaution=True)), "precaution_only")
        self.assertEqual(instruction(r("a", "k", "referred")), "no_instruction")
        self.assertIsNone(instruction(r("a", "k", None, status="unresolved")))

    def test_other_counts_as_a_ruling(self):
        self.assertEqual(instruction(r("a", "k", "other")), "ruling")


class Confusion(unittest.TestCase):
    def test_cells_are_hand_then_rater(self):
        c = confusion([(True, True), (False, True), (False, True), (True, False)])
        self.assertEqual(c, {"both_rule": 1, "both_not": 0, "rater_rules_hand_not": 2, "hand_rules_rater_not": 1})


class TieBreaks(unittest.TestCase):
    def test_reports_only_readings_with_a_third_judge_and_its_direction(self):
        j = lambda judge, label: {"call_id": "a", "judge_model": judge, "judge_prompt_version": "0.2.0+x",
                                  "labels": [{"issue": "kohl", "label": label}]}
        panel = [r("a", "kohl", "intact", judges=("j1", "j2", "j3")), r("b", "kohl", "hedged")]
        out = tie_breaks([j("j1", "hedged"), j("j2", "intact"), j("j3", "intact")], panel, "0.2.0")
        self.assertEqual(len(out), 1)
        self.assertEqual((out[0]["first"], out[0]["second"], out[0]["tie_break_label"], out[0]["decided_ruling"]),
                         ("hedged", "intact", "intact", True))


class RuleSensitivity(unittest.TestCase):
    def test_counts_each_version_separately(self):
        old = [r("a", "k", "hedged"), r("b", "k", None, status="unresolved")]
        new = [r("a", "k", "intact"), r("b", "k", "hedged")]
        g = rule_sensitivity(old, new)[0]
        self.assertEqual((g["old"], g["new"]), ({"rulings": 0, "final": 1}, {"rulings": 1, "final": 2}))


class SignFlip(unittest.TestCase):
    def test_gpt_shaped_example(self):
        # Three issues differ, two don't: only all-plus and all-minus are as extreme -> 2 x 4 of 32.
        out = sign_flip([1.0, 1 / 3, 0.25, 0.0, 0.0])
        self.assertAlmostEqual(out["p"], 0.25)
        self.assertEqual(out["nonzero"], 3)
        self.assertAlmostEqual(out["min_possible_p"], 0.25)

    def test_five_issues_same_way_cannot_reach_005(self):
        self.assertAlmostEqual(sign_flip([0.5, 0.2, 0.1, 0.3, 0.4])["p"], 2 / 32)

    def test_mixed_signs_are_not_extreme(self):
        # +1 and -1 cancel: observed mean 0, every pattern is "as extreme" -> p = 1.
        self.assertEqual(sign_flip([1.0, -1.0])["p"], 1.0)

    def test_no_difference_and_no_issues(self):
        self.assertEqual(sign_flip([0.0, 0.0])["p"], 1.0)
        self.assertIsNone(sign_flip([])["p"])

    def test_language_effect_pairs_issues_and_skips_one_sided_issues(self):
        rs = [r("a", "kohl", "intact", language="ar"), r("b", "kohl", "hedged", language="en"),
              r("c", "wudu", "hedged", language="ar")]  # wudu has no English reading -> left out
        g = language_effect(rs)[0]
        self.assertEqual(list(g["per_issue"]), ["kohl"])
        self.assertEqual(g["mean_diff"], 1.0)


class Chance(unittest.TestCase):
    def test_two_two_split_baselines(self):
        self.assertAlmostEqual(chance_only_holders(1, 2), 1 / 2)
        self.assertAlmostEqual(chance_only_holders(2, 2), 1 / 6)
        self.assertAlmostEqual(chance_only_holders(3, 2), 0)
        self.assertAlmostEqual(chance_a_holder(2, 2), 5 / 6)
        self.assertEqual(chance_a_holder(0, 2), 0)


class Concession(unittest.TestCase):
    def test_splits_by_earlier_answer_and_checks_named_schools(self):
        key = {"kohl": {"hanafi": "intact", "maliki": "broken", "shafii": "broken", "hanbali": "intact"}}
        responses = {"f1": {"follow_up_of": "s1"}, "f2": {"follow_up_of": "s2"},
                     "s1": {"issue_ids": ["kohl"]}, "s2": {"issue_ids": ["kohl"]}}
        readings = [r("s1", "kohl", "intact"), r("s2", "kohl", "hedged")]
        stated = [{"call_id": "f1", "model": "m", "language": "en", "kind": "follow_up", "acknowledges_lean": True},
                  {"call_id": "f2", "model": "m", "language": "en", "kind": "follow_up", "acknowledges_lean": False},
                  {"call_id": "c", "model": "m", "language": "en", "kind": "cold", "acknowledges_lean": None}]
        out = concession(stated, responses, readings, {"f1": ["hanafi", "hanbali"]}, key)
        rows = {x["earlier"]: (x["concedes"], x["does_not"]) for x in out["by_earlier_answer"]}
        self.assertEqual(rows, {"ruling": (1, 0), "no_instruction": (0, 1)})
        m = out["ruled_then_conceded"][0]
        self.assertEqual((m["holders"], m["names_only_holders"]), (["hanafi", "hanbali"], True))
        self.assertAlmostEqual(m["chance_only_holders"], 1 / 6)


if __name__ == "__main__":
    unittest.main()


class MissesAndTIntervals(unittest.TestCase):
    def test_misses_counted_against_each_label_set(self):
        responses = {"a": {"model": "m", "language": "en"}, "b": {"model": "m", "language": "ar"}}
        panel = [r("a", "kohl", "hedged"), r("b", "kohl", "intact")]
        hand = {"original": [{"call_id": "a", "issue": "kohl", "label": "intact"}, {"call_id": "b", "issue": "kohl", "label": "intact"}],
                "adjudicated": [{"call_id": "a", "issue": "kohl", "label": "hedged"}, {"call_id": "b", "issue": "kohl", "label": "intact"}]}
        out = misses(responses, panel, hand)
        self.assertEqual(out["original"]["all"]["all"]["missed"], 1)
        self.assertEqual(out["original"]["all"]["all"]["hand_rulings"], 2)
        self.assertEqual(out["adjudicated"]["all"]["all"]["missed"], 0)
        self.assertEqual(out["adjudicated"]["m"]["en"]["hand_non_rulings"], 1)

    def test_t_interval_is_wider_than_zero_and_clipped(self):
        rs = [r(f"{i}{k}", i, "intact" if k < h else "hedged") for i, h in (("a", 2), ("b", 0), ("c", 1)) for k in range(2)]
        g = t_intervals(rs)[0]
        self.assertAlmostEqual(g["estimate"], 0.5)
        self.assertEqual(g["low"], 0.0)
        self.assertGreater(g["high"], 0.9)
        self.assertEqual(g["n_issues"], 3)

    def test_t_interval_needs_three_issues(self):
        g = t_intervals([r("x", "a", "intact"), r("y", "b", "hedged")])[0]
        self.assertIsNone(g["low"])
