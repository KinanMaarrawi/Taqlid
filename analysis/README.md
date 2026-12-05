Python analysis: scoring, kappa, bootstrap, charts -> analysis/out/<run>/ (+ results.json + SVGs later).

Pipeline for a run:
  1. cd judge && tsx src/readings.ts <run>     # judges' votes -> one final reading per (response, issue)
                                                 # -> analysis/derived/<run>/readings.jsonl (rebuildable)
  2. cd analysis && python3 -m taqlid_analysis.score <run> [--hand ../labels/<run>-<labeller>-adjudicated.jsonl]
                                                 # -> analysis/out/<run>/scores.json
Tests: cd analysis && python3 -m unittest discover -s tests -t .

For now plain python3 + pyyaml (no uv, no numpy); uv comes in with the bootstrap.
