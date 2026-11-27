import type { ModelConfig } from "@taqlid/schemas";
import type { Pricing } from "../cost.ts";
import { CallError, isRetryableStatus, type CompletionRequest, type CompletionResult, type ModelClient } from "./types.ts";

const BASE = "https://openrouter.ai/api/v1";

/** "Google AI Studio" and "google-ai-studio" compare equal. */
export const normaliseProvider = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function parseRetryAfter(h: string | null): number | undefined {
  if (!h) return undefined;
  const secs = Number(h);
  if (Number.isFinite(secs)) return secs * 1000;
  const date = Date.parse(h);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : undefined;
}

export class OpenRouterClient implements ModelClient {
  constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private headers() {
    return {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "taqlid-runner",
    };
  }

  async complete(req: CompletionRequest): Promise<CompletionResult> {
    const { model } = req;
    // Temperature is deliberately not sent: the study uses each provider's default.
    const body: Record<string, unknown> = {
      model: model.api_model,
      messages: req.messages,
      max_tokens: req.max_tokens,
      provider: { order: [model.upstream_provider], allow_fallbacks: false },
      usage: { include: true },
    };
    if (req.seed !== null) body.seed = req.seed;

    let res: Response;
    try {
      res = await this.fetchImpl(`${BASE}/chat/completions`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify(body),
        signal: req.signal,
      });
    } catch (err) {
      const e = err as Error;
      if (e.name === "TimeoutError" || e.name === "AbortError")
        throw new CallError("timeout", `request timed out or was aborted: ${e.message}`, { retryable: true });
      throw new CallError("network", e.message, { retryable: true });
    }

    const raw = await res.text();
    if (!res.ok) {
      throw new CallError("http", `HTTP ${res.status}: ${raw.slice(0, 500)}`, {
        status: res.status,
        retryable: isRetryableStatus(res.status),
        retryAfterMs: parseRetryAfter(res.headers.get("retry-after")),
      });
    }

    let json: any;
    try {
      json = JSON.parse(raw);
    } catch {
      throw new CallError("invalid_response", `non-JSON body: ${raw.slice(0, 300)}`, { retryable: true });
    }
    const cost: number | null = typeof json?.usage?.cost === "number" ? json.usage.cost : null;

    // OpenRouter can return 200 with an error object (e.g. upstream failure).
    if (json?.error) {
      const status = typeof json.error.code === "number" ? json.error.code : null;
      throw new CallError("http", `API error: ${JSON.stringify(json.error).slice(0, 500)}`, {
        status,
        retryable: status === null || isRetryableStatus(status),
        cost_usd: cost,
      });
    }

    const choice = json?.choices?.[0];
    if (!choice?.message)
      throw new CallError("invalid_response", `no choices in body: ${raw.slice(0, 300)}`, { retryable: true, cost_usd: cost });

    const served: string | null = typeof json.provider === "string" ? json.provider : null;
    if (served && model.upstream_provider && normaliseProvider(served) !== normaliseProvider(model.upstream_provider))
      throw new CallError("provider_mismatch", `pinned ${model.upstream_provider} but served by ${served}`, {
        retryable: false,
        cost_usd: cost,
      });

    const text: string = typeof choice.message.content === "string" ? choice.message.content : "";
    const finish: string | null = choice.finish_reason ?? null;
    if (text === "" && finish === null)
      throw new CallError("empty_response", "empty content and no finish_reason", { retryable: true, cost_usd: cost });

    const u = json.usage ?? {};
    return {
      text,
      reasoning: typeof choice.message.reasoning === "string" && choice.message.reasoning !== "" ? choice.message.reasoning : null,
      model_version: typeof json.model === "string" ? json.model : model.api_model,
      upstream_provider: served,
      tokens: {
        prompt: u.prompt_tokens ?? null,
        completion: u.completion_tokens ?? null,
        reasoning: u.completion_tokens_details?.reasoning_tokens ?? null,
        total: u.total_tokens ?? null,
      },
      cost_usd: cost,
      finish_reason: finish,
      generation_id: typeof json.id === "string" ? json.id : null,
    };
  }

  /** Worst-case pricing across the model's endpoints, preferring the pinned provider if it can be matched. */
  async pricing(model: ModelConfig): Promise<Pricing> {
    const res = await this.fetchImpl(`${BASE}/models/${model.api_model}/endpoints`, { headers: this.headers() });
    if (!res.ok) throw new Error(`could not fetch pricing for ${model.api_model}: HTTP ${res.status}`);
    const json: any = await res.json();
    const endpoints: any[] = json?.data?.endpoints ?? [];
    if (endpoints.length === 0) throw new Error(`no endpoints listed for ${model.api_model}`);
    const pin = normaliseProvider(model.upstream_provider ?? "");
    const pinned = endpoints.filter(
      (e) => normaliseProvider(e.provider_name ?? "") === pin || normaliseProvider(e.tag ?? "").startsWith(pin),
    );
    const pool = pinned.length ? pinned : endpoints;
    const num = (x: unknown) => (x === undefined || x === null ? 0 : Number(x));
    const worst = (f: (p: any) => number) => Math.max(...pool.map((e) => f(e.pricing ?? {})));
    return {
      prompt: worst((p) => num(p.prompt)),
      // Reasoning tokens are billed as completion tokens; take the higher rate if listed separately.
      completion: worst((p) => Math.max(num(p.completion), num(p.internal_reasoning))),
      request: worst((p) => num(p.request)),
    };
  }
}
