import type { ChatMessage, FailureRecord, ModelConfig } from "@taqlid/schemas";
import type { Pricing } from "../cost.ts";

export interface CompletionRequest {
  model: ModelConfig;
  messages: ChatMessage[];
  max_tokens: number;
  seed: number | null;
  signal: AbortSignal;
}

export interface CompletionResult {
  text: string;
  reasoning: string | null;
  model_version: string;
  upstream_provider: string | null;
  tokens: { prompt: number | null; completion: number | null; reasoning: number | null; total: number | null };
  cost_usd: number | null;
  finish_reason: string | null;
  generation_id: string | null;
}

export interface ModelClient {
  complete(req: CompletionRequest): Promise<CompletionResult>;
  /** Published per-token pricing for the model on its pinned provider (worst case if several). */
  pricing(model: ModelConfig): Promise<Pricing>;
}

export type ErrorKind = FailureRecord["error"]["kind"];

export class CallError extends Error {
  constructor(
    readonly kind: ErrorKind,
    message: string,
    readonly opts: { status?: number | null; retryable: boolean; retryAfterMs?: number; cost_usd?: number | null },
  ) {
    super(message);
  }
  get status() {
    return this.opts.status ?? null;
  }
  get retryable() {
    return this.opts.retryable;
  }
}

export function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 409 || status === 425 || status === 429 || status >= 500;
}
