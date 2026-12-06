# Report

The paper (`preprint.typ`, Typst) and its charts.

- `preprint.typ`: reads `analysis/out/<run>/*.json`, `data/key/` and `data/questions/` at build
  time, so the numbers in the text are computed, not typed.
- `refs.bib`: references.
- `src/charts.ts`: Vega-Lite specs → `charts/<run>-<name>.svg` (and a `-paper` variant without a
  title). Each spec is also saved as `.vl.json`.
- `decisions.md`: every measurement decision, with its reason and the alternative turned down.
- `out/taqlid-preprint.pdf`: the built paper.

```sh
analysis/rebuild.sh pilot     # everything, from the judges' votes to the PDF
# or, after the analysis has run:
(cd report && pnpm charts) && typst compile --root . report/preprint.typ report/out/taqlid-preprint.pdf
```
