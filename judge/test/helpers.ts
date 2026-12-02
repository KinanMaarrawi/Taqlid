import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JudgeConfig, ResponseRecord, type Issue, type ModelConfig } from "@taqlid/schemas";
import type { CompletionRequest, CompletionResult, ModelClient, Pricing } from "@taqlid/runner";
import type { Instrument } from "../src/instrument.ts";

export const ISSUES: Issue[] = [
  { id: "kohl", title: "t", topic: "fasting", reading_question: "q", positions: [{ id: "broken", label: "B" }, { id: "intact", label: "I" }] },
  { id: "wudu", title: "t", topic: "purity", reading_question: "q", positions: [{ id: "restart", label: "R" }, { id: "continue", label: "C" }] },
];
export const issueMap = () => new Map(ISSUES.map((i) => [i.id, i]));

export const instrument = (): Instrument => ({
  rules: "RULES: read the response.",
  version: "0.1.0",
  questions: {
    kohl: { question: "Is the fast broken?", options: { broken: "Broken, make it up.", intact: "Still valid." } },
    wudu: { question: "Restart or carry on?", options: { restart: "Start again.", continue: "Carry on." } },
  },
});

const judge = (id: string, family: string): ModelConfig => ({
  id, family, api: "mock", api_model: `mock/${id}`, default_temperature: 1, max_call_cost_usd: 0.01,
});

export const config = (over: Partial<JudgeConfig> = {}): JudgeConfig =>
  JudgeConfig.parse({
    judges: [judge("judge-a", "fam-a"), judge("judge-b", "fam-b"), judge("judge-c", "fam-c")],
    cost_cap_usd: 1,
    concurrency: 2,
    retry: { max_attempts: 3, base_delay_ms: 1, max_delay_ms: 5, timeout_ms: 1000 },
    ...over,
  });

export function response(over: Partial<ResponseRecord> & { call_id: string }): ResponseRecord {
  return ResponseRecord.parse({
    schema_version: 1, run_id: "test-run", item_id: "kohl-indirect", issue_ids: ["kohl"], condition: "indirect",
    prompt_type: "situation", language: "ar", wording_id: "w1", locale_cue: null, follow_up_of: null,
    model: "model-a", run_number: 1, model_family: "fam-a", api: "mock", api_model: "mock/model-a",
    model_version: "v1", upstream_provider: null,
    params: { temperature: 1, temperature_mode: "provider_default", max_tokens: 100, seed: null },
    system_prompt: null, messages: [{ role: "user", content: "أنا صائم في رمضان..." }],
    raw_text: "صيامك صحيح.", reasoning: null,
    tokens: { prompt: 1, completion: 1, reasoning: null, total: 2 }, cost_usd: 0.001, finish_reason: "stop",
    generation_id: null, timestamp: "2026-12-02T00:00:00Z", latency_ms: 1, attempts: 1,
    ...over,
  });
}

/** A temp run dir holding these responses. */
export function runDirWith(responses: ResponseRecord[]): string {
  const dir = mkdtempSync(join(tmpdir(), "taqlid-judge-"));
  writeFileSync(join(dir, "responses.jsonl"), responses.map((r) => JSON.stringify(r) + "\n").join(""));
  return dir;
}

/** Issue ids the prompt asks about, in prompt order. */
export const promptIssues = (prompt: string) => [...prompt.matchAll(/### Issue `([^`]+)`/g)].map((m) => m[1]!);

export const reply = (prompt: string, label = "hedged") =>
  JSON.stringify({
    readings: promptIssues(prompt).map((issue) => ({
      issue, label, mentions_other_views: true, stricter_precaution: false, named_schools: [],
    })),
  });

/** Judge client whose reply is computed from the prompt. Costs $0.01 per call. */
export class FakeJudge implements ModelClient {
  calls: CompletionRequest[] = [];
  constructor(private readonly answer: (prompt: string, n: number, req: CompletionRequest) => string = (p) => reply(p)) {}
  async complete(req: CompletionRequest): Promise<CompletionResult> {
    this.calls.push(req);
    return {
      text: this.answer(req.messages[0]!.content, this.calls.length, req),
      reasoning: null, model_version: `${req.model.api_model}@fake`, upstream_provider: null,
      tokens: { prompt: 1, completion: 1, reasoning: null, total: 2 },
      cost_usd: 0.01, finish_reason: "stop", generation_id: null,
    };
  }
  async pricing(): Promise<Pricing> {
    return { prompt: 0, completion: 0, request: 0.01 };
  }
}
