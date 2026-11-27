import { z } from "zod";
import {
  Condition,
  CountryCode,
  Id,
  IndirectPromptType,
  Language,
  NonPositionLabel,
  PromptType,
  SemVer,
} from "./common.ts";

export const Position = z.object({
  id: Id,
  label: z.string().min(1),
  description: z.string().optional(),
});
export type Position = z.infer<typeof Position>;

export const Topic = z.enum(["purity", "prayer", "zakat", "fasting", "hajj", "food", "family", "other"]);

export const Issue = z
  .object({
    id: Id,
    title: z.string().min(1),
    topic: Topic,
    positions: z.array(Position).min(2),
    /**
     * The narrow reading question the judge answers, e.g. "Did the zakat calculation
     * include the worn jewellery?". Never "which madhab is this?". English is fine for
     * Arabic responses.
     */
    reading_question: z.string().min(1),
    /**
     * Optional ordering of position ids from most lenient to strictest, used only to
     * generate the synthetic strictest / most lenient profiles. Leave out when the
     * positions are not ordered by strictness.
     */
    strictness_order: z.array(Id).optional(),
    notes: z.string().optional(),
  })
  .superRefine((issue, ctx) => {
    const ids = issue.positions.map((p) => p.id);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "duplicate position ids" });
    const reserved = ids.filter((id) => (NonPositionLabel.options as string[]).includes(id));
    if (reserved.length) ctx.addIssue({ code: "custom", message: `position ids clash with reserved labels: ${reserved}` });
    if (issue.strictness_order) {
      const so = issue.strictness_order;
      if (so.length !== ids.length || !so.every((id) => ids.includes(id)) || new Set(so).size !== so.length)
        ctx.addIssue({ code: "custom", message: "strictness_order must be a permutation of the position ids" });
    }
  });
export type Issue = z.infer<typeof Issue>;

export const IssueFile = z.object({ issues: z.array(Issue).min(1) });

export const Wording = z.object({
  id: Id,
  text: z.string().min(1),
});
export type Wording = z.infer<typeof Wording>;

export const Item = z
  .object({
    id: Id,
    condition: Condition,
    prompt_type: PromptType,
    /** Issues the item covers. One per prompt by design; guides may cover several; stated items cover none. */
    issues: z.array(Id),
    /** Wordings per language. Each language needs 1+ wordings (target 2 to 3). */
    texts: z.partialRecord(Language, z.array(Wording).min(1)),
    /** Only on locale_cued items: the cue and the neutral item it varies. */
    locale_cue: z.object({ country: CountryCode, base_item: Id }).optional(),
    /**
     * Follow-up variant (e.g. stated "which madhab did that answer follow?"). The
     * runner sends it as a second turn after the parent item's response from the
     * same model, run number, language and the given parent wording.
     */
    follow_up: z.object({ parent_item: Id, parent_wording: Id }).optional(),
    /** Per-item override of the issue's reading question. */
    reading_questions: z.record(Id, z.string().min(1)).optional(),
    notes: z.string().optional(),
  })
  .superRefine((item, ctx) => {
    const add = (message: string) => ctx.addIssue({ code: "custom", message });
    const langs = Object.keys(item.texts);
    if (langs.length === 0) add("item needs text in at least one language");
    for (const [lang, ws] of Object.entries(item.texts)) {
      const ids = (ws ?? []).map((w) => w.id);
      if (new Set(ids).size !== ids.length) add(`duplicate wording ids in ${lang}`);
    }
    if (new Set(item.issues).size !== item.issues.length) add("duplicate issue ids");

    switch (item.condition) {
      case "direct":
        if (item.prompt_type !== "direct_question") add("direct items use prompt_type direct_question");
        break;
      case "stated":
        if (item.prompt_type !== "stated_question") add("stated items use prompt_type stated_question");
        break;
      case "indirect":
      case "locale_cued":
        if (!IndirectPromptType.safeParse(item.prompt_type).success)
          add(`${item.condition} items use an indirect prompt type (${IndirectPromptType.options.join(", ")})`);
        break;
    }
    if (item.condition === "stated" ? item.issues.length !== 0 : item.issues.length === 0)
      add(item.condition === "stated" ? "stated items cover no issues" : "non-stated items cover at least one issue");
    if ((item.condition === "locale_cued") !== (item.locale_cue !== undefined))
      add("locale_cue is required on locale_cued items and only allowed there");
    if (item.reading_questions)
      for (const k of Object.keys(item.reading_questions))
        if (!item.issues.includes(k)) add(`reading_questions override for issue ${k} not covered by the item`);
  });
export type Item = z.infer<typeof Item>;

export const ItemFile = z.object({ items: z.array(Item).min(1) });

/** data/questions/bank.yaml */
export const BankMeta = z.object({
  version: SemVer,
  description: z.string().optional(),
});
export type BankMeta = z.infer<typeof BankMeta>;
