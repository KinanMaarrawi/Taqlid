# Analysis

Python (3.11+, PyYAML only; no numpy). Reads the run files and writes JSON to `analysis/out/<run>/`.
Nothing here calls a model.

Rebuild everything for a run, from the judges' votes to the PDF (free, a few seconds):

```sh
analysis/rebuild.sh pilot
```

What it runs, in order:

| Step | Module | Writes |
|---|---|---|
| Judges' votes → one final reading per (reply, issue) | `judge/src/readings.ts` | `analysis/derived/<run>/readings.jsonl` (not committed, rebuilt) |
| How often each model rules, and agreement with each school's profile | `taqlid_analysis.score` | `scores.json` |
| Judges against the blind hand labels: raw agreement and Cohen's κ | `taqlid_analysis.agreement` | `agreement.json` |
| What the models say they follow (cold and follow-up) | `taqlid_analysis.stated` | `stated.json` |
| 95% bootstrap intervals over issues for every rate | `taqlid_analysis.bootstrap` | `intervals.json` |
| Same answer when asked again or reworded | `taqlid_analysis.consistency` | `consistency.json` |
| Robustness: rules revision, judge misses, t intervals, sign-flip test, run details | `taqlid_analysis.checks` | `checks.json` |
| The website's game rounds | `taqlid_analysis.game` | `site/public/data/rounds.json` |

Then `report/src/charts.ts` draws the charts and Typst builds the paper, which reads these JSON
files directly, so the numbers in the text come from the files.

Each module's docstring explains its method. The choices behind them (issues weighted equally,
hand labels replacing the judges' readings where they exist, no interval under three issues) are
logged with their reasons in `report/decisions.md`.

Tests: `cd analysis && python3 -m unittest discover -s tests -t .`
