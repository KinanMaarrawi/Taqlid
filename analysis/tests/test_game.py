import unittest

from taqlid_analysis.game import history, rounds


def resp(model, wording="w1", run=1, lang="en", text=None):
    return {"call_id": f"{model}-{wording}-{run}-{lang}", "item_id": "arafat-indirect", "language": lang,
            "wording_id": wording, "run_number": run, "model": model, "upstream_provider": "P",
            "raw_text": "reply", "messages": [{"content": text or f"q-{wording}-{lang}"}]}


MODELS = ["gpt-6-2-sol", "claude-sonnet-5-5", "gemini-4-hydrogen"]


class GameExport(unittest.TestCase):
    def test_history_counts_rulings_out_of_read_replies_only(self):
        rs = [resp("gpt-6-2-sol", w, run) for w in ("w1", "w2") for run in (1, 2)]
        labels = {rs[0]["call_id"]: "ruling", rs[1]["call_id"]: "unread",
                  rs[2]["call_id"]: "no_instruction", rs[3]["call_id"]: "ruling"}
        h = history(rs, labels)[("arafat", "en", "gpt-6-2-sol")]
        self.assertEqual(h, {"asked": 4, "read": 3, "ruled": 2})

    def test_history_keeps_languages_apart(self):
        rs = [resp("gpt-6-2-sol", lang="en"), resp("gpt-6-2-sol", lang="ar")]
        h = history(rs, {r["call_id"]: "ruling" for r in rs})
        assert h[("arafat", "en", "gpt-6-2-sol")]["asked"] == 1
        assert h[("arafat", "ar", "gpt-6-2-sol")]["asked"] == 1

    def test_rounds_group_one_reply_per_model_and_attach_history(self):
        rs = [resp(m, w) for m in MODELS for w in ("w1", "w2")]
        out = rounds(rs, {r["call_id"]: "no_instruction" for r in rs})
        assert [r["id"] for r in out] == ["arafat-en-w1-r1", "arafat-en-w2-r1"]
        assert {x["m"] for x in out[0]["replies"]} == {"gpt", "claude", "gemini"}
        assert all(x["asked"] == 2 and x["ruled"] == 0 for x in out[0]["replies"])

    def test_rounds_reject_mismatched_prompts(self):
        rs = [resp(m) for m in MODELS]
        rs[2]["messages"][0]["content"] = "something else"
        with self.assertRaisesRegex(ValueError, "different text"):
            rounds(rs, {r["call_id"]: "ruling" for r in rs})
