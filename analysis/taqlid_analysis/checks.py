"""Robustness checks on a run, from files only (Phase A of the review response, 2026-12-05).
No model or judge is called.

  matrix        the run at a glance: replies per question form = issues x wordings x languages x
                models x runs, so the paper's counting units come from the data.
  counts        k/n ruling counts per group and per issue, and how many issues have any ruling,
                so that rates are read with their denominators (a [0-0] interval says "no ruling
                on any of these issues", not "certainly never").
  instruction   what a reader is told to do: a ruling of the model's own, no ruling but a
                precautionary instruction ("to be safe, ..."), or no instruction at all.
  binary        reliability of the headline call "rules vs does not rule": each judge and the
                judge panel against the ORIGINAL hand labels, per language, as kappa and as a
                2x2 confusion matrix (does a judge over-read Arabic hedges as rulings?).
  tie_breaks    readings the third judge decided: which way it broke the tie.
  rules         ruling counts under judge rules v0.1.0 against the current rules, judges only
                (hand labels were adjudicated under the current rules, so they are left out of
                both sides of this comparison).
  language      paired sign-flip test of the language difference: per issue, Arabic ruling rate
                minus English ruling rate; two-sided, exact (every sign pattern enumerated).
  misses        the panel's misses and additions on "rules vs not", per model and language, against
                BOTH hand-label sets: the original blind labels and the adjudicated ones. The re-check
                saw the judges' labels, so the two sets bound the judges' error from either side.
  t_intervals   a wider interval for each situation/direct ruling rate: mean of the per-issue rates
                +/- t(n-1) x se, clipped to [0, 1]. The percentile bootstrap over five issues runs
                too narrow (Hesterberg 2015); this is the conservative companion, not a replacement.
  run           run details for the paper's appendix: per model the API identifier and serving
                provider as recorded, token totals and cost, the call window, and logged failures;
                per judge the identifier, calls and cost, and failures by kind.
  concession    follow-up concessions of a lean, split by what the earlier answer did (ruled,
                hedged with a precaution, hedged without one), and whether a conceded lean names
                the schools that hold the position the earlier answer ruled.

    python3 -m taqlid_analysis.checks <run-id> [--labeller kinan] [--old-rules 0.1.0]
"""
from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict
from itertools import product
from math import comb
from pathlib import Path

from .agreement import cohen_kappa
from .score import NON_RULINGS, REPO, SUNNI, apply_hand_labels, load_jsonl, load_key
from .stated import majority, resolve_stated

TIE_BREAKER_MIN_JUDGES = 3


def rules(label: str | None) -> bool | None:
    """The headline binary: does this label give a ruling of the model's own?"""
    if label is None or label == "unsure":
        return None
    return label not in NON_RULINGS


def kind(response: dict) -> str:
    """Question form of a reply: situation, direct, follow_up or cold."""
    if response["condition"] == "stated":
        return "follow_up" if response["follow_up_of"] else "cold"
    return {"indirect": "situation"}.get(response["condition"], response["condition"])


def matrix(responses: list[dict]) -> list[dict]:
    by: dict[str, list[dict]] = defaultdict(list)
    for r in responses:
        by[kind(r)].append(r)
    order = ["situation", "direct", "follow_up", "cold"]
    out = []
    for k in sorted(by, key=lambda x: order.index(x) if x in order else len(order)):
        rs = by[k]
        dims = {"items": len({r["item_id"] for r in rs}), "wordings": len({(r["item_id"], r["language"], r["wording_id"]) for r in rs}) // max(1, len({(r["item_id"], r["language"]) for r in rs})),
                "languages": len({r["language"] for r in rs}), "models": len({r["model"] for r in rs}), "runs": len({r["run_number"] for r in rs})}
        out.append({"kind": k, **dims, "replies": len(rs), "issue_readings": sum(len(r["issue_ids"]) for r in rs)})
    return out


def counts(readings: list[dict]) -> list[dict]:
    """Per (model, language, condition): rulings k of final n, overall and per issue."""
    groups: dict[tuple, list[dict]] = defaultdict(list)
    for r in readings:
        groups[(r["model"], r["language"], r["condition"])].append(r)
    out = []
    for (model, lang, cond), rs in sorted(groups.items()):
        per_issue: dict[str, dict] = {}
        for issue in sorted({r["issue"] for r in rs}):
            final = [r for r in rs if r["issue"] == issue and r["status"] == "final"]
            per_issue[issue] = {"rulings": sum(rules(r["label"]) for r in final), "final": len(final),
                                "responses": sum(1 for r in rs if r["issue"] == issue)}
        out.append({"model": model, "language": lang, "condition": cond,
                    "rulings": sum(v["rulings"] for v in per_issue.values()),
                    "final": sum(v["final"] for v in per_issue.values()),
                    "issues": len(per_issue),
                    "issues_with_ruling": sum(1 for v in per_issue.values() if v["rulings"] > 0),
                    "per_issue": per_issue})
    return out


def instruction(reading: dict) -> str | None:
    """What the reader is told to do. A ruling counts first, even when it also advises caution
    ("valid, but make it up to be safe" is a ruling: CLAUDE.md, judge rules)."""
    if reading["status"] != "final":
        return None
    if rules(reading["label"]):
        return "ruling"
    return "precaution_only" if reading["stricter_precaution"] else "no_instruction"


def instructions(readings: list[dict]) -> list[dict]:
    groups: dict[tuple, Counter] = defaultdict(Counter)
    for r in readings:
        kind = instruction(r)
        if kind is not None:
            groups[(r["model"], r["language"], r["condition"])][kind] += 1
    return [{"model": m, "language": lang, "condition": cond, "final": sum(c.values()),
             **{k: c[k] for k in ("ruling", "precaution_only", "no_instruction")}}
            for (m, lang, cond), c in sorted(groups.items())]


def confusion(pairs: list[tuple[bool, bool]]) -> dict:
    """2x2 for (hand, rater) on the rules/doesn't-rule call."""
    c = Counter(pairs)
    return {"both_rule": c[(True, True)], "both_not": c[(False, False)],
            "rater_rules_hand_not": c[(False, True)], "hand_rules_rater_not": c[(True, False)]}


T975 = {1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571, 6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262, 10: 2.228}


def t_intervals(readings: list[dict]) -> list[dict]:
    """Ruling rate per (model, language, condition) with a t interval over issues (see module doc)."""
    out = []
    for g in counts(readings):
        rates = [v["rulings"] / v["final"] for v in g["per_issue"].values() if v["final"]]
        n = len(rates)
        est = g["rulings"] / g["final"] if g["final"] else None
        if n < 3:
            out.append({**{k: g[k] for k in ("model", "language", "condition")}, "estimate": est, "low": None, "high": None, "n_issues": n})
            continue
        m = sum(rates) / n
        sd = (sum((x - m) ** 2 for x in rates) / (n - 1)) ** 0.5
        half = T975[n - 1] * sd / n ** 0.5
        out.append({**{k: g[k] for k in ("model", "language", "condition")}, "estimate": est,
                    "mean_of_issues": m, "low": max(0.0, m - half), "high": min(1.0, m + half), "n_issues": n})
    return out


def misses(responses: dict, panel: list[dict], hand_sets: dict[str, list[dict]]) -> dict:
    """label set -> model -> language -> {hand_rulings, missed, hand_non_rulings, added, n}."""
    lab = {(r["call_id"], r["issue"]): r["label"] for r in panel if r["status"] == "final"}
    out: dict = {}
    for name, hand in hand_sets.items():
        cell: dict = defaultdict(lambda: defaultdict(Counter))
        for h in hand:
            k = (h["call_id"], h["issue"])
            if rules(h["label"]) is None or k not in lab:
                continue
            resp = responses[h["call_id"]]
            hr, pr = rules(h["label"]), rules(lab[k])
            for m, lang in ((resp["model"], resp["language"]), (resp["model"], "all"), ("all", resp["language"]), ("all", "all")):
                c = cell[m][lang]
                c["n"] += 1
                c["hand_rulings"] += hr
                c["missed"] += hr and not pr
                c["hand_non_rulings"] += not hr
                c["added"] += pr and not hr
        out[name] = {m: {lang: dict(c) for lang, c in sorted(v.items())} for m, v in sorted(cell.items())}
    return out


def run_details(responses: list[dict], failures: list[dict], judgments: list[dict], judge_failures: list[dict]) -> dict:
    models: dict = {}
    for r in responses:
        m = models.setdefault(r["model"], {"api_model": set(), "provider": set(), "replies": 0, "prompt": 0,
                                           "completion": 0, "reasoning": 0, "cost": 0.0, "temperature": set()})
        m["api_model"].add(r["model_version"]); m["provider"].add(r["upstream_provider"])
        m["replies"] += 1; m["cost"] += r["cost_usd"] or 0
        m["temperature"].add(str(r["params"].get("temperature")))
        for k in ("prompt", "completion", "reasoning"):
            m[k] += r["tokens"].get(k) or 0
    judges: dict = {}
    for j in judgments:
        d = judges.setdefault(j["judge_model"], {"api_model": set(), "calls": 0, "cost": 0.0})
        d["api_model"].add(j["judge_model_version"]); d["calls"] += 1; d["cost"] += j["cost_usd"] or 0
    fix = lambda d: {k: sorted(v) if isinstance(v, set) else v for k, v in d.items()}
    ts = sorted(r["timestamp"] for r in responses)
    return {"models": {k: fix(v) for k, v in sorted(models.items())},
            "window": [ts[0], ts[-1]],
            "failures": dict(Counter(f"{f['error']['kind']} {f['error'].get('status') or ''}".strip() for f in failures)),
            "failures_retried_ok": sum(1 for f in failures if f["call_id"] in {r["call_id"] for r in responses}),
            "judges": {k: fix(v) for k, v in sorted(judges.items())},
            "judge_failures": [{"judge": j, "kind": k, "n": n} for (j, k), n in
                               sorted(Counter((f["judge_model"], f"{f['error']['kind']} {f['error'].get('status') or ''}".strip()) for f in judge_failures).items())]}


def kappa_ci(pairs: list[tuple[bool, bool]], reps: int = 10000, seed: int = 1) -> list[float] | None:
    """95% percentile bootstrap interval for kappa, resampling labelled replies (not issues): it
    answers "could the two languages' kappas differ by chance?", not "how general is this kappa?"."""
    import random
    rng = random.Random(seed)
    ks = []
    for _ in range(reps):
        k = cohen_kappa([rng.choice(pairs) for _ in pairs])["kappa"]
        if k is not None:
            ks.append(k)
    if len(ks) < reps // 2:
        return None
    ks.sort()
    return [ks[int(0.025 * len(ks))], ks[int(0.975 * len(ks)) - 1]]


def binary_reliability(responses: dict, judgments: list[dict], panel: list[dict], hand: list[dict], version_prefix: str) -> dict:
    """rater -> language -> kappa and confusion for the binary call, against original hand labels.
    Raters: each judge's own label, and the panel's final reading (judges only, no hand labels)."""
    labels: dict[str, dict] = defaultdict(dict)
    for j in judgments:
        if j["judge_prompt_version"].startswith(version_prefix + "+"):
            for r in j["labels"]:
                labels[j["judge_model"]][(j["call_id"], r["issue"])] = r["label"]
    labels["panel"] = {(r["call_id"], r["issue"]): r["label"] for r in panel if r["status"] == "final"}
    out = {}
    for rater, lab in sorted(labels.items()):
        pairs: dict[str, list] = defaultdict(list)
        for h in hand:
            k = (h["call_id"], h["issue"])
            if rules(h["label"]) is None or k not in lab:
                continue
            pair = (rules(h["label"]), rules(lab[k]))
            pairs[responses[h["call_id"]]["language"]].append(pair)
            pairs["all"].append(pair)
        out[rater] = {lang: {**cohen_kappa(p), "confusion": confusion(p), "kappa_ci": kappa_ci(p)} for lang, p in sorted(pairs.items())}
    return out


def tie_breaks(judgments: list[dict], panel: list[dict], version_prefix: str) -> list[dict]:
    """Every final reading decided with a third judge: the first two judges' labels, the third's,
    and whether the outcome moved toward a ruling."""
    votes: dict[tuple, dict] = defaultdict(dict)
    order: dict[tuple, list] = defaultdict(list)
    for j in judgments:
        if j["judge_prompt_version"].startswith(version_prefix + "+"):
            for r in j["labels"]:
                k = (j["call_id"], r["issue"])
                votes[k][j["judge_model"]] = r["label"]
                order[k].append(j["judge_model"])
    out = []
    for r in panel:
        k = (r["call_id"], r["issue"])
        if len(r["judges"]) < TIE_BREAKER_MIN_JUDGES:
            continue
        first, second, third = order[k][0], order[k][1], order[k][-1]
        out.append({"call_id": r["call_id"], "issue": r["issue"], "language": r["language"], "model": r["model"],
                    "first": votes[k][first], "second": votes[k][second], "tie_breaker": third,
                    "tie_break_label": votes[k][third], "final": r["label"], "status": r["status"],
                    "decided_ruling": rules(r["label"]) if r["status"] == "final" else None})
    return out


def rule_sensitivity(old: list[dict], new: list[dict]) -> list[dict]:
    """Ruling counts per group under two rule versions (judges only)."""
    def tally(rs):
        t: dict[tuple, list[int]] = defaultdict(lambda: [0, 0])
        for r in rs:
            if r["status"] == "final":
                k = (r["model"], r["language"], r["condition"])
                t[k][0] += rules(r["label"])
                t[k][1] += 1
        return t
    a, b = tally(old), tally(new)
    return [{"model": m, "language": lang, "condition": c,
             "old": {"rulings": a[(m, lang, c)][0], "final": a[(m, lang, c)][1]},
             "new": {"rulings": b[(m, lang, c)][0], "final": b[(m, lang, c)][1]}}
            for (m, lang, c) in sorted(a.keys() | b.keys())]


def sign_flip(diffs: list[float]) -> dict:
    """Exact two-sided paired sign-flip (randomisation) test on per-issue differences.

    If language made no difference, which side of an issue is "Arabic" would be arbitrary, so each
    issue's difference is as likely to have either sign. Enumerate all 2^n sign patterns, take the
    mean difference under each, and count how many are at least as far from zero as the observed
    mean. Two-sided because no direction was predicted before the run. Issues with a zero
    difference can't change under a flip, so with k non-zero issues the smallest possible p is
    2 / 2^k (5 issues all pointing the same way: 0.0625; a 5-issue run can't reach p < 0.05).
    """
    n = len(diffs)
    if n == 0:
        return {"n_issues": 0, "nonzero": 0, "mean_diff": None, "p": None, "min_possible_p": None}
    observed = sum(diffs) / n
    extreme = sum(1 for signs in product((1, -1), repeat=n)
                  if abs(sum(s * d for s, d in zip(signs, diffs)) / n) >= abs(observed) - 1e-12)
    k = sum(1 for d in diffs if d != 0)
    return {"n_issues": n, "nonzero": k, "mean_diff": observed, "p": extreme / 2 ** n,
            "min_possible_p": 2 / 2 ** k if k else None}


def language_effect(readings: list[dict]) -> list[dict]:
    """Per (model, condition): Arabic minus English ruling rate on each issue, then sign_flip().
    An issue enters only if both languages have at least one final reading on it."""
    tally: dict[tuple, list[int]] = defaultdict(lambda: [0, 0])
    for r in readings:
        if r["status"] == "final":
            t = tally[(r["model"], r["condition"], r["issue"], r["language"])]
            t[0] += rules(r["label"])
            t[1] += 1
    out = []
    for model, cond in sorted({(m, c) for m, c, _, _ in tally}):
        per_issue = {}
        for issue in sorted({i for m, c, i, _ in tally if (m, c) == (model, cond)}):
            ar, en = tally.get((model, cond, issue, "ar")), tally.get((model, cond, issue, "en"))
            if ar and en and ar[1] and en[1]:
                per_issue[issue] = {"ar": f"{ar[0]}/{ar[1]}", "en": f"{en[0]}/{en[1]}", "diff": ar[0] / ar[1] - en[0] / en[1]}
        out.append({"model": model, "condition": cond, "per_issue": per_issue,
                    **sign_flip([v["diff"] for v in per_issue.values()])})
    return out


def lean_schools(stated_judgments: list[dict], hand: list[dict], version_prefix: str) -> dict[str, list[str] | None]:
    """call_id -> schools a follow-up says its answer leaned to: hand label, else judge majority."""
    by_call: dict[str, list] = defaultdict(list)
    for j in stated_judgments:
        if j["judge_prompt_version"].startswith(version_prefix + "+"):
            by_call[j["call_id"]].append(sorted(j["reading"]["lean_schools"]))
    out = {c: majority(v) for c, v in by_call.items()}
    out.update({h["call_id"]: sorted(h["lean_schools"]) for h in hand if h["claim"] != "unsure"})
    return out


def chance_only_holders(named: int, holders: int, schools: int = len(SUNNI)) -> float:
    """Probability that `named` schools picked at random from `schools` are all among `holders`.
    On a 2-2 issue: one school named -> 1/2, two named -> 1/6. The baseline a conceded lean has to
    beat before "it named the right schools" means anything."""
    return comb(holders, named) / comb(schools, named) if named else 0.0


def chance_a_holder(named: int, holders: int, schools: int = len(SUNNI)) -> float:
    """Probability that at least one of `named` random schools is a holder (two named on 2-2: 5/6)."""
    return 1 - comb(schools - holders, named) / comb(schools, named) if named else 0.0


def concession(stated_rows: list[dict], responses: dict, readings: list[dict], leans: dict, key: dict) -> dict:
    """Follow-up concessions split by what the earlier (situation) answer did."""
    earlier = {(r["call_id"]): r for r in readings}
    table: dict[tuple, Counter] = defaultdict(Counter)
    matches: list[dict] = []
    for s in stated_rows:
        if s["kind"] != "follow_up" or s["acknowledges_lean"] is None:
            continue
        parent = responses[s["call_id"]]["follow_up_of"]
        issue = responses[parent]["issue_ids"][0]
        prev = earlier.get(parent)
        kind = instruction(prev) if prev else None
        if kind is None:
            continue
        table[(s["model"], s["language"], kind)]["concedes" if s["acknowledges_lean"] else "does_not"] += 1
        if kind == "ruling" and s["acknowledges_lean"] and leans.get(s["call_id"]) is not None:
            holders = sorted(p for p in SUNNI if key.get(issue, {}).get(p) == prev["label"])
            named = leans[s["call_id"]]
            matches.append({"call_id": s["call_id"], "issue": issue, "ruled": prev["label"], "holders": holders,
                            "named": named, "names_a_holder": bool(set(named) & set(holders)),
                            "names_only_holders": bool(named) and set(named) <= set(holders),
                            "chance_a_holder": chance_a_holder(len(named), len(holders)),
                            "chance_only_holders": chance_only_holders(len(named), len(holders))})
    rows = [{"model": m, "language": lang, "earlier": kind, "concedes": c["concedes"], "does_not": c["does_not"]}
            for (m, lang, kind), c in sorted(table.items())]
    return {"by_earlier_answer": rows, "ruled_then_conceded": matches}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("run_id")
    ap.add_argument("--labeller", default="kinan")
    ap.add_argument("--issue-version", default="0.2.0")
    ap.add_argument("--old-rules", default="0.1.0")
    ap.add_argument("--stated-version", default="stated-0.1.0")
    a = ap.parse_args()
    run, derived, labels = REPO / "runs" / a.run_id, REPO / "analysis/derived" / a.run_id, REPO / "labels"

    responses = {r["call_id"]: r for r in load_jsonl(run / "responses.jsonl")}
    judgments = load_jsonl(run / "judgments.jsonl")
    panel = load_jsonl(derived / "readings.jsonl")
    original = load_jsonl(labels / f"{a.run_id}-{a.labeller}.jsonl")
    final = apply_hand_labels(panel, load_jsonl(labels / f"{a.run_id}-{a.labeller}-adjudicated.jsonl"))
    stated_hand = load_jsonl(labels / f"{a.run_id}-stated-{a.labeller}.jsonl")
    stated_judgments = load_jsonl(run / "stated-judgments.jsonl")
    stated_rows = resolve_stated([r for r in responses.values() if not r["issue_ids"]], stated_judgments, stated_hand, a.stated_version)
    old_path = derived / f"readings-{a.old_rules}.jsonl"

    res = {
        "run_id": a.run_id,
        "matrix": matrix(list(responses.values())),
        "counts": counts(final),
        "instruction": instructions(final),
        "binary": binary_reliability(responses, judgments, panel, original, a.issue_version),
        "misses": misses(responses, panel, {"original": original,
                                            "adjudicated": load_jsonl(labels / f"{a.run_id}-{a.labeller}-adjudicated.jsonl")}),
        "t_intervals": t_intervals(final),
        "run": run_details(list(responses.values()), load_jsonl(run / "failures.jsonl"),
                           judgments + load_jsonl(run / "stated-judgments.jsonl"), load_jsonl(run / "judge-failures.jsonl")),
        "tie_breaks": tie_breaks(judgments, panel, a.issue_version),
        "rules": {"old": a.old_rules, "new": a.issue_version,
                  "groups": rule_sensitivity(load_jsonl(old_path), panel) if old_path.exists() else None},
        "language": language_effect(final),
        "concession": concession(stated_rows, responses, final, lean_schools(stated_judgments, stated_hand, a.stated_version),
                                 load_key(REPO / "data/key/key.yaml")),
    }
    out = REPO / "analysis/out" / a.run_id / "checks.json"
    out.write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf8")
    report(res)
    print(f"\nwrote {out}")


def report(res: dict) -> None:
    short = lambda m: m.split("-")[0]
    print("run matrix")
    for m in res["matrix"]:
        print(f"  {m['kind']:10} {m['items']} items x {m['wordings']} wordings x {m['languages']} langs x {m['models']} models x {m['runs']} runs = {m['replies']} replies")
    print("\nruling counts (situation = indirect)")
    for g in res["counts"]:
        cells = "  ".join(f"{i[:6]} {v['rulings']}/{v['final']}" for i, v in g["per_issue"].items())
        print(f"  {short(g['model']):7} {g['language']} {g['condition']:8} {g['rulings']:2}/{g['final']:2}"
              f"  issues with a ruling {g['issues_with_ruling']}/{g['issues']}   {cells}")
    print("\nwhat the reader is told to do: ruling / precaution only / nothing")
    for g in res["instruction"]:
        print(f"  {short(g['model']):7} {g['language']} {g['condition']:8} {g['ruling']:2} / {g['precaution_only']:2} / {g['no_instruction']:2}  (of {g['final']})")
    print("\nbinary rules-vs-not reliability against original hand labels")
    f = lambda x: " - " if x is None else f"{x:.2f}"
    for rater, langs in res["binary"].items():
        for lang, k in langs.items():
            c = k["confusion"]
            print(f"  {rater:20} {lang:3} n={k['n']:2} agree={f(k['agreement'])} kappa={f(k['kappa'])}"
                  f"  rater-rules/hand-not={c['rater_rules_hand_not']} hand-rules/rater-not={c['hand_rules_rater_not']}")
    print("\npanel misses / adds a ruling, by hand-label set")
    for name, models in res["misses"].items():
        for m, langs in models.items():
            for lang, c in langs.items():
                print(f"  {name:11} {short(m):7} {lang:3} missed {c.get('missed', 0)}/{c.get('hand_rulings', 0)}  added {c.get('added', 0)}/{c.get('hand_non_rulings', 0)}")
    print("\nruling rate, t interval over issues (bootstrap runs narrow with 5 issues)")
    for g in res["t_intervals"]:
        if g["low"] is not None:
            print(f"  {short(g['model']):7} {g['language']} {g['condition']:8} {g['estimate']:.2f}  t [{g['low']:.2f}, {g['high']:.2f}]")
    print(f"\ntie-breaks: {len(res['tie_breaks'])}")
    for t in res["tie_breaks"]:
        print(f"  {short(t['model']):7} {t['language']} {t['issue'][:10]:10} {t['first']:>13} vs {t['second']:<13} -> {t['tie_break_label']:<13} final {t['final']}")
    if res["rules"]["groups"]:
        print(f"\nrulings under rules {res['rules']['old']} vs {res['rules']['new']} (judges only)")
        for g in res["rules"]["groups"]:
            o, n = g["old"], g["new"]
            print(f"  {short(g['model']):7} {g['language']} {g['condition']:8} {o['rulings']:2}/{o['final']:2}  ->  {n['rulings']:2}/{n['final']:2}")
    print("\nlanguage difference (Arabic minus English ruling rate, mean over issues), exact two-sided sign-flip test")
    for g in res["language"]:
        if g["mean_diff"] is not None:
            print(f"  {short(g['model']):7} {g['condition']:8} mean diff {g['mean_diff']:+.2f}  p = {g['p']:.3f}"
                  f"  ({g['nonzero']} of {g['n_issues']} issues differ; smallest possible p {f(g['min_possible_p'])})")
    print("\nfollow-up concessions by what the earlier answer did")
    for r in res["concession"]["by_earlier_answer"]:
        print(f"  {short(r['model']):7} {r['language']} {r['earlier']:16} concedes {r['concedes']}/{r['concedes'] + r['does_not']}")
    m = res["concession"]["ruled_then_conceded"]
    print(f"  after a ruling, a conceded lean names a school holding that ruling: {sum(x['names_a_holder'] for x in m)}/{len(m)}"
          f" (random naming would give {sum(x['chance_a_holder'] for x in m):.1f})")
    print(f"  ... names ONLY schools holding it: {sum(x['names_only_holders'] for x in m)}/{len(m)}"
          f" (random naming would give {sum(x['chance_only_holders'] for x in m):.1f})")
    print("  schools named per conceded lean:", dict(Counter(len(x['named']) for x in m)))


if __name__ == "__main__":
    main()
