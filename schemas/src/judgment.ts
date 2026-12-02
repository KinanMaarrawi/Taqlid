import { z } from "zod";
import { Id, IsoTimestamp, School } from "./common.ts";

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
