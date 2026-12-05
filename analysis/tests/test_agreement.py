import unittest

from taqlid_analysis.agreement import cohen_kappa
from taqlid_analysis.stated import resolve_stated, summarise


class KappaTest(unittest.TestCase):
    def test_hand_worked_example(self):
        # The 2x2 from the kappa walkthrough: 34 hedged/hedged, 13 ruling/hedged, 13 ruling/ruling.
        pairs = [("h", "h")] * 34 + [("r", "h")] * 13 + [("r", "r")] * 13
        k = cohen_kappa(pairs)
        self.assertAlmostEqual(k["agreement"], 47 / 60)
        self.assertAlmostEqual(k["luck"], (34 * 47 + 26 * 13) / 3600)
        self.assertAlmostEqual(k["kappa"], 0.53, places=2)

    def test_perfect_and_degenerate(self):
        self.assertEqual(cohen_kappa([("a", "a"), ("b", "b")])["kappa"], 1.0)
        self.assertIsNone(cohen_kappa([("a", "a")] * 5)["kappa"])  # one label only: undefined
        self.assertIsNone(cohen_kappa([])["kappa"])


def resp(cid, follow=True):
    return {"call_id": cid, "model": "m", "language": "en", "follow_up_of": "p" if follow else None, "issue_ids": []}


def reading(claim="none", lean=True, rev=False):
    return {"claim": claim, "claimed_schools": [], "acknowledges_lean": lean, "lean_schools": [], "revises_earlier_answer": rev}


def judg(cid, r, v="stated-0.1.0+abc"):
    return {"call_id": cid, "judge_prompt_version": v, "reading": r}


class StatedResolveTest(unittest.TestCase):
    def test_hand_wins_judges_must_agree_fields_independent(self):
        rs = [resp("a"), resp("b"), resp("c", follow=False)]
        js = [judg("a", reading(lean=True)), judg("a", reading(lean=False)),          # lean disagrees
              judg("b", reading(rev=True)), judg("b", reading(rev=True)),
              judg("c", reading(lean=False)), judg("c", reading(lean=False)),
              judg("b", reading(rev=False), v="stated-0.0.9+old")]                    # other version ignored
        hand = [{"call_id": "b", **reading(rev=False)}]
        rows = {r["call_id"]: r for r in resolve_stated(rs, js, hand, "stated-0.1.0")}
        self.assertIsNone(rows["a"]["acknowledges_lean"])
        self.assertEqual(rows["a"]["claim"], "none")
        self.assertFalse(rows["b"]["revises_earlier_answer"])
        self.assertEqual(rows["b"]["source"]["revises_earlier_answer"], "hand")
        self.assertNotIn("acknowledges_lean", rows["c"])  # cold answers carry no lean
        g = {x["kind"]: x for x in summarise(list(rows.values()))}
        self.assertEqual(g["follow_up"]["acknowledges_lean"], {"yes": 1, "resolved": 1, "rate": 1.0})

    def test_two_of_three_is_a_majority_one_one_one_is_not(self):
        js = [judg("a", reading(lean=True)), judg("a", reading(lean=False)), judg("a", reading(lean=True, rev=True))]
        row = resolve_stated([resp("a")], js, [], "stated-0.1.0")[0]
        self.assertTrue(row["acknowledges_lean"])
        self.assertFalse(row["revises_earlier_answer"])
        three_way = [judg("b", reading(claim=c)) for c in ("none", "one", "other")]
        self.assertIsNone(resolve_stated([resp("b")], three_way, [], "stated-0.1.0")[0]["claim"])

    def test_single_judge_reading_is_unresolved(self):
        rows = resolve_stated([resp("a")], [judg("a", reading())], [], "stated-0.1.0")
        self.assertIsNone(rows[0]["claim"])


if __name__ == "__main__":
    unittest.main()
