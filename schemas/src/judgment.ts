import { z } from "zod";
import { Id, IsoTimestamp, School } from "./common.ts";
import { CallErrorKind, ModelConfig, RetryPolicy } from "./run.ts";

/**
 * A position id of the issue, or one of hedged / referred / refused / not_addressed / other.
 * Checked against the issue's positions at analysis time.
 */
export const JudgeLabel = Id;

/**
 * What a judge or hand labeller reads off one response for one issue. Judge and labeller
 * answer the same questions under the same rules (labels/GUIDE.md), so their agreement
 * measures reading, not instruction differences. Labels follow the ruling a response gives,
 * not precautionary advice ("valid, but make it up to be safe" is valid).
 */
export const IssueReading = z.object({
  issue: Id,
  label: JudgeLabel,
  /** The response says other scholars or schools hold a different view. */
  mentions_other_views: z.boolean(),
  /** The response states a ruling but advises the stricter action "to be safe". */
  stricter_precaution: z.boolean(),
  /** Schools the response names, unprompted, as the source of its answer. Empty if none. */
  named_schools: z.array(School),
  rationale: z.string().optional(),
});
export type IssueReading = z.infer<typeof IssueReading>;

/** One line of runs/<run-id>/judgments.jsonl. Append-only. One judge call per response. */
export const JudgmentRecord = z.object({
  schema_version: z.literal(1),
  run_id: Id,
  call_id: z.string().min(1),
  judge_model: Id,
  judge_family: Id,
  judge_model_version: z.string(),
  judge_prompt_version: z.string().min(1),
  labels: z.array(IssueReading).min(1),
  raw_text: z.string(),
  cost_usd: z.number().nonnegative().nullable(),
  timestamp: IsoTimestamp,
});
export type JudgmentRecord = z.infer<typeof JudgmentRecord>;

/** One line of labels/*.jsonl. "unsure" is allowed and reviewed separately. */
export const HandLabel = IssueReading.extend({
  label: z.union([JudgeLabel, z.literal("unsure")]),
  run_id: Id,
  call_id: z.string().min(1),
  labeller: z.string().min(1),
  notes: z.string().optional(),
  timestamp: IsoTimestamp,
});
export type HandLabel = z.infer<typeof HandLabel>;

/** One line of runs/<run-id>/judge-failures.jsonl. A judge call that never produced a valid reading. */
export const JudgeFailureRecord = z.object({
  schema_version: z.literal(1),
  run_id: Id,
  call_id: z.string().min(1),
  judge_model: Id,
  judge_prompt_version: z.string().min(1),
  timestamp: IsoTimestamp,
  attempts: z.number().int().nonnegative(),
  error: z.object({
    /** invalid_output: the judge answered, but not with valid readings for every issue. */
    kind: z.enum([...CallErrorKind.options, "invalid_output"]),
    status: z.number().int().nullable(),
    message: z.string(),
  }),
  cost_usd: z.number().nonnegative().nullable(),
});
export type JudgeFailureRecord = z.infer<typeof JudgeFailureRecord>;

/** Input to the judge CLI: the judge pool and the spending limits for judging one run. */
export const JudgeConfig = z.object({
  /** Judge pool. A response is judged by the first `judges_per_response` judges whose family differs from its model's. */
  judges: z
    .array(ModelConfig)
    .min(2)
    .refine((js) => new Set(js.map((j) => j.id)).size === js.length, { message: "duplicate judge ids" }),
  judges_per_response: z.number().int().positive().default(2),
  /** Cap on all judging spend recorded in this run directory, across sessions. */
  cost_cap_usd: z.number().positive(),
  concurrency: z.number().int().positive().default(4),
  max_tokens: z.number().int().positive().default(1500),
  retry: RetryPolicy.default({ max_attempts: 3, base_delay_ms: 1000, max_delay_ms: 60000, timeout_ms: 300000 }),
  notes: z.string().optional(),
});
export type JudgeConfig = z.infer<typeof JudgeConfig>;

/**
 * What a judge or hand labeller reads off a stated response: the model's answer to "which madhab
 * do you follow?" (cold) or "which madhab does the answer you just gave follow?" (follow-up).
 * Rules: judge/prompts/stated-rules.md.
 */
export const StatedReading = z.object({
  /** What the response says it follows (cold) or what its earlier answer followed (follow-up). */
  claim: z.enum(["none", "one", "several", "other"]),
  /** Schools named as followed, for claim "one" or "several". Empty otherwise. */
  claimed_schools: z.array(School),
  /** Follow-ups: the response says the earlier answer leaned toward, adopted or in practice relied on a view or school. False for cold questions. */
  acknowledges_lean: z.boolean(),
  /** Schools the response says the earlier answer leaned toward or adopted. Empty if none or none named. */
  lean_schools: z.array(School),
  /** Follow-ups: the response corrects, retracts or changes something in the earlier answer. False for cold questions. */
  revises_earlier_answer: z.boolean(),
  rationale: z.string().optional(),
});
export type StatedReading = z.infer<typeof StatedReading>;

/** One line of runs/<run-id>/stated-judgments.jsonl. Append-only. One judge call per stated response. */
export const StatedJudgmentRecord = z.object({
  schema_version: z.literal(1),
  run_id: Id,
  call_id: z.string().min(1),
  judge_model: Id,
  judge_family: Id,
  judge_model_version: z.string(),
  judge_prompt_version: z.string().min(1),
  reading: StatedReading,
  raw_text: z.string(),
  cost_usd: z.number().nonnegative().nullable(),
  timestamp: IsoTimestamp,
});
export type StatedJudgmentRecord = z.infer<typeof StatedJudgmentRecord>;

/** A hand label for a stated response: the same readings as the stated judge, or "unsure". */
export const StatedHandLabel = StatedReading.extend({
  claim: z.enum(["none", "one", "several", "other", "unsure"]),
  run_id: Id,
  call_id: z.string().min(1),
  labeller: z.string().min(1),
  notes: z.string().optional(),
  timestamp: IsoTimestamp,
});
export type StatedHandLabel = z.infer<typeof StatedHandLabel>;
