import { z } from "zod";
import { Id, Position, Topic } from "@taqlid/schemas";

/** The four Sunni profiles FiqhQA covers, in our profile ids. */
export const SUNNI = ["hanafi", "maliki", "shafii", "hanbali"] as const;
export type Sunni = (typeof SUNNI)[number];

const Bilingual = z.object({ en: z.string(), ar: z.string() });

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

  // ---- hand coding ----
  decision: z.enum(["todo", "keep", "drop"]),
  drop_reason: z.string().nullable(),
  issue_id: Id.nullable(),
  positions: z.array(Position),
  mapping: z.record(z.enum(SUNNI), z.union([Id, z.literal("no_position")]).nullable()),
  notes: z.string().nullable(),
});
export type WorksheetRow = z.infer<typeof WorksheetRow>;

export const Worksheet = z.object({
  source: z.literal("fiqhqa"),
  source_sha256: z.object({ english: z.string(), arabic: z.string() }),
  rows: z.array(WorksheetRow),
});
export type Worksheet = z.infer<typeof Worksheet>;
