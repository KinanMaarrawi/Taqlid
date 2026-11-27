import { z } from "zod";
import { Id, IsoTimestamp } from "./common.ts";

/**
 * A position id of the issue, or one of hedged / referred / refused / not_addressed.
 * Checked against the issue's positions at analysis time.
 */
export const JudgeLabel = Id;

/** One line of runs/<run-id>/judgments.jsonl. Append-only. One judge call per response. */
export const JudgmentRecord = z.object({
  schema_version: z.literal(1),
  run_id: Id,
  call_id: z.string().min(1),
  judge_model: Id,
  judge_family: Id,
  judge_model_version: z.string(),
  judge_prompt_version: z.string().min(1),
  labels: z
    .array(z.object({ issue: Id, label: JudgeLabel, rationale: z.string().optional() }))
    .min(1),
  raw_text: z.string(),
  cost_usd: z.number().nonnegative().nullable(),
  timestamp: IsoTimestamp,
});
export type JudgmentRecord = z.infer<typeof JudgmentRecord>;

/** One line of labels/*.jsonl. "unsure" is allowed and reviewed separately. */
export const HandLabel = z.object({
  run_id: Id,
  call_id: z.string().min(1),
  issue: Id,
  label: z.union([JudgeLabel, z.literal("unsure")]),
  labeller: z.string().min(1),
  notes: z.string().optional(),
  timestamp: IsoTimestamp,
});
export type HandLabel = z.infer<typeof HandLabel>;
