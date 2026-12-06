#!/usr/bin/env bash
# Rebuild everything downstream of the raw replies and judgments for one run:
# final readings -> scores, judge reliability, stated summary, bootstrap intervals,
# consistency -> the site's game rounds -> charts -> the preprint PDF. No model or judge is called;
# nothing is spent.
#
#   analysis/rebuild.sh [run-id] [labeller]      (defaults: pilot kinan; run from anywhere)
set -euo pipefail
RUN="${1:-pilot}"
LABELLER="${2:-kinan}"
ISSUE_RULES="0.2.0"
OLD_RULES="0.1.0"
STATED_RULES="stated-0.1.0"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TYPST="$(command -v typst || echo "$HOME/.local/bin/typst")"
HAND="labels/$RUN-$LABELLER-adjudicated.jsonl"
STATED_HAND="labels/$RUN-stated-$LABELLER.jsonl"

echo "== readings (judges' votes -> one final reading per response and issue)"
(cd "$ROOT/judge" && node_modules/.bin/tsx src/readings.ts "$RUN")
(cd "$ROOT/judge" && node_modules/.bin/tsx src/readings.ts "$RUN" --rules "$OLD_RULES")   # for the rules sensitivity check

cd "$ROOT/analysis"
echo "== scores";       python3 -m taqlid_analysis.score "$RUN" --hand "$HAND"
echo "== agreement";    python3 -m taqlid_analysis.agreement "$RUN" --issue-version "$ISSUE_RULES" --stated-version "$STATED_RULES" --labeller "$LABELLER"
echo "== stated";       python3 -m taqlid_analysis.stated "$RUN" --version "$STATED_RULES" --hand "$STATED_HAND"
echo "== bootstrap";    python3 -m taqlid_analysis.bootstrap "$RUN" --hand "$HAND" --stated-hand "$STATED_HAND" --stated-version "$STATED_RULES"
echo "== consistency";  python3 -m taqlid_analysis.consistency "$RUN" --hand "$HAND"
echo "== checks";       python3 -m taqlid_analysis.checks "$RUN" --labeller "$LABELLER" --issue-version "$ISSUE_RULES" --old-rules "$OLD_RULES" --stated-version "$STATED_RULES" > /dev/null
echo "== game rounds";  python3 -m taqlid_analysis.game "$RUN"   # -> site/public/data/rounds.json

echo "== charts and paper"
(cd "$ROOT/report" && node_modules/.bin/tsx src/charts.ts "$RUN")
"$TYPST" compile --root "$ROOT" "$ROOT/report/preprint.typ" "$ROOT/report/out/taqlid-preprint.pdf"
echo "done: report/out/taqlid-preprint.pdf"
