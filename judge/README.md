# Judge

Reads each response and answers the narrow reading question for every issue it covers.
Never asks "which madhab is this?": the answer key maps positions to schools at analysis.

- `prompts/rules.md`: the labelling rules. Hand labellers follow the same text, word for word,
  so judge-vs-human agreement measures reading, not instruction differences.
- `prompts/questions.yaml`: one reading question per issue; option keys are the issue's position ids.
  Kept out of the question bank on purpose: changing a reading question means re-judging, never
  re-running models (the runner refuses a bank whose hash differs from the run's manifest).
- `src/judge.ts`: one call per (response, judge), appended to `runs/<run-id>/judgments.jsonl`.
  Resumable on (call, judge, prompt version); a changed rule or question re-judges only the
  responses it touches. A judge never reads its own model family.
- Stated items and follow-ups (no issues) are skipped here; they need their own reading.

```
pnpm judge plan <run-id> --config judge/configs/<config>.yaml
pnpm judge run  <run-id> --config judge/configs/<config>.yaml
```
