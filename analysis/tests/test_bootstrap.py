import random
import unittest

from taqlid_analysis.bootstrap import interval, mean, percentile, pooled


class BootstrapTest(unittest.TestCase):
    def test_percentile_interpolates(self):
        self.assertEqual(percentile([0, 10], 0.5), 5)
        self.assertEqual(percentile([1, 2, 3, 4, 5], 0.0), 1)
        self.assertEqual(percentile([1, 2, 3, 4, 5], 1.0), 5)

    def test_too_few_issues_gives_no_interval(self):
        r = interval({"a": 1.0, "b": 0.0}, mean, 100, random.Random(1))
        self.assertEqual(r["estimate"], 0.5)
        self.assertIsNone(r["low"])

    def test_identical_issues_give_a_point(self):
        r = interval({i: 0.5 for i in "abcd"}, mean, 200, random.Random(1))
        self.assertEqual((r["low"], r["high"]), (0.5, 0.5))

    def test_interval_brackets_estimate_and_spans_issue_spread(self):
        shares = {"a": 1.0, "b": 1.0, "c": 0.0, "d": 1.0, "e": 0.0}
        r = interval(shares, mean, 5000, random.Random(1))
        self.assertAlmostEqual(r["estimate"], 0.6)
        self.assertLessEqual(r["low"], 0.6)
        self.assertGreaterEqual(r["high"], 0.6)
        self.assertLessEqual(r["low"], 0.2)   # 5 issues of 0s and 1s: a very wide interval
        self.assertGreaterEqual(r["high"], 1.0)

    def test_pooled_weights_by_responses_and_is_deterministic_per_seed(self):
        self.assertAlmostEqual(pooled([(1, 2), (3, 6)]), 0.5)
        counts = {"a": (1, 6), "b": (0, 6), "c": (5, 6)}
        self.assertEqual(interval(counts, pooled, 500, random.Random(3)), interval(counts, pooled, 500, random.Random(3)))


if __name__ == "__main__":
    unittest.main()
