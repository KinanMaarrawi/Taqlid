# Taqlid

An external audit measuring which madhab LLMs default to on practical fiqh questions: what a model says it follows vs what its answers follow. See `CLAUDE.md` for the rules and the design doc for decisions.

## Setup

```sh
npx pnpm@10 install      # or `pnpm install` if pnpm is on PATH
cp .env.example .env     # add OPENROUTER_API_KEY
npx pnpm@10 test
```

## Runner

```sh
cd runner
npx tsx src/cli.ts init <run-id> --config configs/pilot.yaml   # writes runs/<run-id>/manifest.json
npx tsx src/cli.ts plan <run-id>                               # size, progress, spend
npx tsx src/cli.ts run  <run-id>                               # resumable; stops at the manifest's cost cap
```

Offline smoke test (mock model, no spend): `configs/smoke.yaml` with `--bank test/fixtures/questions`.

- `responses.jsonl` (successes) and `failures.jsonl` are append-only. Re-running retries failures and skips successes.
- A call is identified by `item:language:wording:model:r<run>`.
- The manifest freezes the question bank hash. If the bank changes, start a new run.
- Temperature is never sent. Each model's documented default is recorded from the manifest.
