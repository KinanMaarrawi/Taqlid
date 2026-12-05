import random
import unittest

from taqlid_analysis.consistency import pairs_by_issue, rates


def rd(issue, w, run, label, status="final"):
    return {"call_id": f"{issue}-indirect:en:{w}:m:r{run}", "issue": issue, "label": label, "status": status}


class ConsistencyTest(unittest.TestCase):
    def test_pairs_split_into_rerun_and_rewording(self):
        rs = [rd("k", "w1", 1, "intact"), rd("k", "w1", 2, "hedged"), rd("k", "w2", 1, "intact"), rd("k", "w2", 2, "broken", status="unresolved")]
        p = pairs_by_issue(rs)
        self.assertEqual(sorted(p["rerun"]["k"]), [("intact", "hedged")])         # w1 r1 vs w1 r2; w2 r2 unresolved
        self.assertEqual(sorted(p["rewording"]["k"]), [("intact", "intact")])     # w1 r1 vs w2 r1

    def test_ruling_stability_ignores_hedge_hedge_pairs(self):
        pairs = {"a": [("hedged", "hedged")] * 8 + [("intact", "hedged"), ("intact", "intact")]}
        r = rates(pairs, 50, random.Random(1))
        self.assertAlmostEqual(r["same_label"]["estimate"], 0.9)
        self.assertAlmostEqual(r["ruling_stability"]["estimate"], 0.5)
        self.assertEqual(r["ruling_stability"]["pairs"], 2)


if __name__ == "__main__":
    unittest.main()
