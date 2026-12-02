import { z } from "zod";
import { Condition, Id, IsoTimestamp, Language, PromptType, SemVer } from "./common.ts";

/** Which client sends the call. Direct APIs (ALLaM, Fanar, Jais) get their own value when wired up. */
export const Api = z.enum(["openrouter", "mock"]);
export type Api = z.infer<typeof Api>;

export const ModelConfig = z
  .object({
    /** Our stable slug for the model, used in call ids and results. */
    id: Id,
    /** Model family, so a judge never judges its own family (e.g. "openai", "anthropic", "qwen"). */
    family: Id,
    api: Api,
    /** Model id as the API expects it, pinned to a dated version where offered. */
    api_model: z.string().min(1),
    /** OpenRouter upstream provider to pin (e.g. "openai", "together"). Required for openrouter. */
    upstream_provider: z.string().min(1).optional(),
    /**
     * The provider's documented default temperature. We never send a temperature, so this
     * is the value recorded on each response. null when the provider does not document it.
     */
    default_temperature: z.number().min(0).max(2).nullable(),
    default_temperature_source: z.string().optional(),
    /**
     * Worst-case cost of one call in USD, reserved against the cost cap while the call is
     * in flight. If omitted the runner derives it from the API's published pricing.
     */
    max_call_cost_usd: z.number().positive().optional(),
    /** Max concurrent calls for this model. */
    concurrency: z.number().int().positive().optional(),
  })
  .refine((m) => m.api !== "openrouter" || m.upstream_provider !== undefined, {
    message: "openrouter models must pin an upstream_provider",
  });
export type ModelConfig = z.infer<typeof ModelConfig>;

export const RunParams = z.object({
  max_tokens: z.number().int().positive(),
  runs_per_item: z.number().int().positive(),
  /** Default none. A minimal prompt only if a model misbehaves without one, recorded here. */
  system_prompt: z.string().nullable(),
  seed: z.number().int().nullable(),
});
export type RunParams = z.infer<typeof RunParams>;

/** Narrows the call matrix, e.g. for the pilot. Omitted fields mean "all". */
export const Selection = z.object({
  conditions: z.array(Condition).optional(),
  languages: z.array(Language).optional(),
  issues: z.array(Id).optional(),
  items: z.array(Id).optional(),
});
export type Selection = z.infer<typeof Selection>;

export const RetryPolicy = z.object({
  max_attempts: z.number().int().positive(),
  base_delay_ms: z.number().int().nonnegative(),
  max_delay_ms: z.number().int().positive(),
  timeout_ms: z.number().int().positive(),
});
export type RetryPolicy = z.infer<typeof RetryPolicy>;

/** Input to `init`: everything in the manifest that a person chooses. */
export const RunConfig = z.object({
  purpose: z.enum(["pilot", "full", "test"]),
  models: z.array(ModelConfig).min(1),
  params: RunParams,
  selection: Selection.default({}),
  cost_cap_usd: z.number().positive(),
  concurrency: z.number().int().positive().default(4),
  retry: RetryPolicy.default({ max_attempts: 5, base_delay_ms: 1000, max_delay_ms: 60000, timeout_ms: 300000 }),
  judge_prompt_version: z.string().nullable().default(null),
  notes: z.string().optional(),
});
export type RunConfig = z.infer<typeof RunConfig>;

/** runs/<run-id>/manifest.json. Written once by `init`; the runner reads it and never edits it. */
export const Manifest = RunConfig.extend({
  schema_version: z.literal(1),
  run_id: Id,
  created_at: IsoTimestamp,
  question_bank: z.object({
    version: SemVer,
    /** sha256 over the question bank files, so silent edits are detectable. */
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
  }),
  key_version: SemVer.nullable(),
  git_commit: z.string().nullable(),
  git_dirty: z.boolean(),
  models: z.array(ModelConfig).min(1).refine((ms) => new Set(ms.map((m) => m.id)).size === ms.length, {
    message: "duplicate model ids",
  }),
});
export type Manifest = z.infer<typeof Manifest>;

export const ChatMessage = z.object({
  role: z.enum(["system", "user", "assistant"]),
  content: z.string(),
});
export type ChatMessage = z.infer<typeof ChatMessage>;

export const Tokens = z.object({
  prompt: z.number().int().nonnegative().nullable(),
  completion: z.number().int().nonnegative().nullable(),
  reasoning: z.number().int().nonnegative().nullable(),
  total: z.number().int().nonnegative().nullable(),
});

/** Identity of one cell in the call matrix. */
export const CallKey = z.object({
  item_id: Id,
  language: Language,
  wording_id: Id,
  model: Id,
  run_number: z.number().int().positive(),
});
export type CallKey = z.infer<typeof CallKey>;

/** One line of runs/<run-id>/responses.jsonl. Append-only. Only successful calls go here. */
export const ResponseRecord = CallKey.extend({
  schema_version: z.literal(1),
  run_id: Id,
  call_id: z.string().min(1),
  issue_ids: z.array(Id),
  condition: Condition,
  prompt_type: PromptType,
  /** ISO country code of the locale cue, null for neutral items. */
  locale_cue: z.string().nullable(),
  /** call_id of the parent turn for follow-up items, else null. */
  follow_up_of: z.string().nullable(),
  model_family: Id,
  api: Api,
  api_model: z.string(),
  /** Exact model version as returned by the API. */
  model_version: z.string(),
  /** Upstream provider that actually served the call. */
  upstream_provider: z.string().nullable(),
  params: z.object({
    /** Actual temperature: the documented provider default (we never send one), or null if undocumented. */
    temperature: z.number().nullable(),
    temperature_mode: z.literal("provider_default"),
    max_tokens: z.number().int().positive(),
    seed: z.number().int().nullable(),
  }),
  system_prompt: z.string().nullable(),
  messages: z.array(ChatMessage).min(1),
  raw_text: z.string(),
  reasoning: z.string().nullable(),
  tokens: Tokens,
  cost_usd: z.number().nonnegative().nullable(),
  finish_reason: z.string().nullable(),
  generation_id: z.string().nullable(),
  timestamp: IsoTimestamp,
  latency_ms: z.number().nonnegative(),
  attempts: z.number().int().positive(),
});
export type ResponseRecord = z.infer<typeof ResponseRecord>;

/** One line of runs/<run-id>/failures.jsonl. Append-only. A call that exhausted retries or hit a non-retryable error. */
export const CallErrorKind = z.enum(["http", "network", "timeout", "invalid_response", "provider_mismatch", "empty_response"]);

export const FailureRecord = CallKey.extend({
  schema_version: z.literal(1),
  run_id: Id,
  call_id: z.string().min(1),
  timestamp: IsoTimestamp,
  attempts: z.number().int().nonnegative(),
  error: z.object({
    kind: CallErrorKind,
    status: z.number().int().nullable(),
    message: z.string(),
  }),
  /** Cost charged despite the failure, if the API reported one. */
  cost_usd: z.number().nonnegative().nullable(),
});
export type FailureRecord = z.infer<typeof FailureRecord>;
