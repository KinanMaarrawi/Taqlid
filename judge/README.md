# Judge

Reads each reply and answers a narrow reading question for the issue it covers. It never asks
"which madhab is this?": the answer key maps positions to schools later, at analysis.

- `prompts/rules.md`: the labelling rules (Appendix C of the paper). Hand labellers follow the
  same text, word for word, so judge-vs-human agreement measures reading, not instructions.
- `prompts/questions.yaml`: one reading question per issue; option keys are the issue's position
  ids. Kept out of the question bank on purpose: changing a reading question means re-judging,
  never re-running models (the runner refuses a bank whose hash differs from the run's manifest).
- `prompts/stated.yaml`: the separate instrument for cold and follow-up replies (claim, concedes
  a lean, revises its earlier answer).
- `src/judge.ts`, `src/stated.ts`: one call per (reply, judge), appended to
  `runs/<run-id>/judgments.jsonl` or `stated-judgments.jsonl`. Resumable on (call, judge, prompt
  version), so a changed rule re-judges only the replies it touches. A judge never reads its own
  company's model, and never sees which model wrote the reply.
- `src/readings.ts`: resolves the votes into one final reading per (reply, issue). The two judges
  must agree; where they don't, a third judge (`configs/pilot-tiebreak.yaml`, run with `--only`
  on the split replies) gives the majority; anything still split is counted as unresolved, never
  dropped silently.

```sh
cd judge
npx tsx src/cli.ts plan <run-id> --config configs/pilot.yaml            # what's left, projected cost
npx tsx src/cli.ts run  <run-id> --config configs/pilot.yaml            # issue readings
npx tsx src/cli.ts run  <run-id> --config configs/pilot.yaml --stated   # cold and follow-up replies
npx tsx src/readings.ts <run-id>                                        # votes -> final readings
```
