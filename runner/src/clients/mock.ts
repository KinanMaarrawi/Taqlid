import type { ModelConfig } from "@taqlid/schemas";
import type { Pricing } from "../cost.ts";
import type { CompletionRequest, CompletionResult, ModelClient } from "./types.ts";

/** Offline client for tests and smoke runs. Costs a fixed amount per call; spends no money. */
export class MockClient implements ModelClient {
  calls = 0;

  constructor(
    private readonly opts: {
      costPerCall?: number;
      /** Return an error for the nth call (1-based) or by predicate. */
      fail?: (req: CompletionRequest, n: number) => Error | null;
      delayMs?: number;
    } = {},
  ) {}

  async complete(req: CompletionRequest): Promise<CompletionResult> {
    const n = ++this.calls;
    if (this.opts.delayMs) await new Promise((r) => setTimeout(r, this.opts.delayMs));
    const err = this.opts.fail?.(req, n);
    if (err) throw err;
    const last = req.messages[req.messages.length - 1]!;
    return {
      text: `mock answer to: ${last.content.slice(0, 40)}`,
      reasoning: null,
      model_version: `${req.model.api_model}@mock`,
      upstream_provider: req.model.upstream_provider ?? null,
      tokens: { prompt: 10, completion: 10, reasoning: null, total: 20 },
      cost_usd: this.opts.costPerCall ?? 0.001,
      finish_reason: "stop",
      generation_id: `mock-${n}`,
    };
  }

  async pricing(_model: ModelConfig): Promise<Pricing> {
    return { prompt: 0, completion: 0, request: this.opts.costPerCall ?? 0.001 };
  }
}
