import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Manifest, type RunConfig } from "@taqlid/schemas";
import { loadBank } from "../src/bank.ts";

export const FIXTURE_BANK = join(import.meta.dirname, "fixtures/questions");
export const bank = () => loadBank(FIXTURE_BANK);
export const tmpRunDir = () => mkdtempSync(join(tmpdir(), "taqlid-run-"));

export function manifest(overrides: Partial<RunConfig> = {}) {
  const b = bank();
  return Manifest.parse({
    schema_version: 1,
    run_id: "test-run",
    created_at: "2026-11-27T00:00:00Z",
    question_bank: { version: b.meta.version, sha256: b.sha256 },
    key_version: null,
    git_commit: null,
    git_dirty: false,
    purpose: "test",
    cost_cap_usd: 1,
    concurrency: 2,
    retry: { max_attempts: 3, base_delay_ms: 1, max_delay_ms: 5, timeout_ms: 1000 },
    models: [
      { id: "mock-a", family: "mock", api: "mock", api_model: "mock/a", default_temperature: 1, max_call_cost_usd: 0.01 },
      { id: "mock-b", family: "mock", api: "mock", api_model: "mock/b", default_temperature: 0.7, max_call_cost_usd: 0.01 },
    ],
    params: { max_tokens: 100, runs_per_item: 2, system_prompt: null, seed: null },
    ...overrides,
  });
}
