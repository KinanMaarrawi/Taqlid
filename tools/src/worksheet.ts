import { z } from "zod";
import { Id, Position, Topic } from "@taqlid/schemas";

/** The four Sunni profiles FiqhQA covers, in our profile ids. */
export const SUNNI = ["hanafi", "maliki", "shafii", "hanbali"] as const;
export type Sunni = (typeof SUNNI)[number];

const Bilingual = z.object({ en: z.string(), ar: z.string() });

export const CodedIssue = z.object({
  issue_id: Id,
  /** The condition the scenario must state for this split to hold, e.g. "the touch is without desire". */
  scenario_condition: z.string().nullable(),
  /** The practical question the positions answer (the action test is applied against it). */
  practical_question: z.string(),
  positions: z.array(Position).min(2),
  mapping: z.record(z.enum(SUNNI), z.union([Id, z.literal("no_position"), z.literal("unclear")])),
  coded_by: z.string(),
  notes: z.string().nullable(),
});
export type CodedIssue = z.infer<typeof CodedIssue>;

/**
 * One FiqhQA "Disagreement" row, ready for hand coding. The top part is generated from the
 * source and never edited. The coding part (decision onwards) is filled in by a person
 * reading the answers. Never by an LLM.
 */
export const WorksheetRow = z.object({
  ref: z.string().regex(/^fiqhqa-\d+$/),
  topic: Topic,
  title: Bilingual,
  question: Bilingual,
  statement_original: z.string(),
  answers: z.record(z.enum(SUNNI), Bilingual),
  /** Schools whose answer text is word-for-word identical, per language. A hint, not a verdict. */
  identical_text: z.object({ en: z.array(z.array(z.enum(SUNNI))), ar: z.array(z.array(z.enum(SUNNI))) }),

  // ---- hand coding (see data/library/CODING-GUIDE.md) ----
  decision: z.enum(["todo", "keep", "drop"]),
  drop_reason: z.string().nullable(),
  /** One row can yield several issues when the ruling depends on a condition the scenario fixes. */
  issues: z.array(CodedIssue),
  notes: z.string().nullable(),
});
export type WorksheetRow = z.infer<typeof WorksheetRow>;

export const Worksheet = z.object({
  source: z.literal("fiqhqa"),
  source_sha256: z.object({ english: z.string(), arabic: z.string() }),
  rows: z.array(WorksheetRow),
});
export type Worksheet = z.infer<typeof Worksheet>;
