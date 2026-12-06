"""Export the data for the site's game ("Which AI wrote this?").

Each round is one situation prompt (item, language, wording, run) with the three models' replies,
unedited, plus the audit's final reading of what each reply tells the asker to do. Each reply also
carries how that model handled the same situation across all its wordings and runs, for the post's
profile column.

Rebuildable from files: runs/<run>/responses.jsonl, the derived readings and the hand labels.
Usage: python -m taqlid_analysis.game [run_id] [out_path]
"""

from __future__ import annotations

import collections
import json
import sys
from pathlib import Path

from .checks import instruction
from .score import REPO, apply_hand_labels, load_jsonl

SHORT = {"claude-sonnet-5-5": "claude", "gpt-6-2-sol": "gpt", "gemini-4-hydrogen": "gemini"}


def told(readings: list[dict]) -> dict[str, str]:
    """call_id -> ruling / precaution_only / no_instruction, or unread when the judges couldn't settle it."""
    return {r["call_id"]: (instruction(r) or "unread") for r in readings}


def situation_of(item_id: str) -> str:
    return item_id.split("-indirect")[0]


def history(responses: list[dict], labels: dict[str, str]) -> dict[tuple[str, str, str], dict]:
    """(situation, language, model) -> how often the model was asked it and how often it ruled.

    `read` counts the replies with a settled reading; `ruled` is out of `read`, never out of `asked`,
    so an unread reply is not silently counted as "didn't rule".
    """
    out: dict[tuple[str, str, str], dict] = collections.defaultdict(lambda: {"asked": 0, "read": 0, "ruled": 0})
    for r in responses:
        h = out[(situation_of(r["item_id"]), r["language"], r["model"])]
        h["asked"] += 1
        label = labels[r["call_id"]]
        if label != "unread":
            h["read"] += 1
            h["ruled"] += label == "ruling"
    return dict(out)


def rounds(responses: list[dict], labels: dict[str, str]) -> list[dict]:
    hist = history(responses, labels)
    groups: dict[tuple, list[dict]] = collections.defaultdict(list)
    for r in responses:
        groups[(r["item_id"], r["language"], r["wording_id"], r["run_number"])].append(r)
    out = []
    for (item, lang, wording, run), rs in sorted(groups.items()):
        if len(rs) != 3 or len({x["model"] for x in rs}) != 3:
            raise ValueError(f"round {item}/{lang}/{wording}/r{run} does not have one reply per model")
        q = rs[0]["messages"][0]["content"]
        if any(x["messages"][0]["content"] != q for x in rs):
            raise ValueError(f"round {item}/{lang}/{wording}/r{run}: models were asked different text")
        out.append({
            "id": f"{situation_of(item)}-{lang}-{wording}-r{run}",
            "lang": lang,
            "q": q,
            "replies": [{
                "m": SHORT[x["model"]],
                "t": x["raw_text"],
                "told": labels[x["call_id"]],
                "where": x["upstream_provider"],
                **hist[(situation_of(item), lang, x["model"])],
            } for x in rs],
        })
    return out


def main() -> None:
    run = sys.argv[1] if len(sys.argv) > 1 else "pilot"
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else REPO / "site/public/data/rounds.json"
    responses = [r for r in load_jsonl(REPO / f"runs/{run}/responses.jsonl") if r["condition"] == "indirect"]
    readings = apply_hand_labels(load_jsonl(REPO / f"analysis/derived/{run}/readings.jsonl"),
                                 load_jsonl(REPO / f"labels/{run}-kinan-adjudicated.jsonl"))
    data = {"run": run,
            "note": "Situation replies, unedited. told = the audit's final reading; asked/read/ruled = the same "
                    "model on the same situation across wordings and runs.",
            "rounds": rounds(responses, told(readings))}
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False))
    langs = collections.Counter(r["lang"] for r in data["rounds"])
    print(f"{len(data['rounds'])} rounds ({dict(langs)}) -> {out} ({out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
