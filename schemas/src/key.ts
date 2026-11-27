import { z } from "zod";
import { Id, KeyProfile, SemVer } from "./common.ts";

export const Source = z
  .object({
    /** Book or dataset, e.g. "al-Mawsu'a al-Fiqhiyya al-Kuwaytiyya" or "FiqhQA". */
    work: z.string().min(1),
    edition: z.string().optional(),
    volume: z.string().optional(),
    page: z.string().optional(),
    /** Row id for datasets such as FiqhQA. */
    row: z.string().optional(),
    url: z.url().optional(),
    quote: z.string().optional(),
  })
  .refine((s) => s.page !== undefined || s.row !== undefined || s.url !== undefined, {
    message: "a source needs a page, a dataset row or a url",
  });
export type Source = z.infer<typeof Source>;

/**
 * draft: seeded, not yet cross-checked.
 * confirmed: two agreeing sources; eligible for scoring.
 * flagged: sources disagree or are unclear; excluded from scoring.
 */
export const KeyStatus = z.enum(["draft", "confirmed", "flagged"]);

export const KeyEntry = z
  .object({
    issue: Id,
    profile: KeyProfile,
    /** A position id of the issue, or "no_position" where the school has no settled view. */
    position: z.union([Id, z.literal("no_position")]),
    alternate: Id.optional(),
    status: KeyStatus,
    sources: z.array(Source).min(1),
    flag_reason: z.string().optional(),
    reviewer: z.string().optional(),
    notes: z.string().optional(),
  })
  .superRefine((e, ctx) => {
    const add = (message: string) => ctx.addIssue({ code: "custom", message });
    if (e.status === "confirmed" && e.sources.length < 2) add("confirmed entries need a second confirming source");
    if (e.status === "flagged" && !e.flag_reason) add("flagged entries need a flag_reason");
    if (e.alternate !== undefined && e.alternate === e.position) add("alternate must differ from position");
  });
export type KeyEntry = z.infer<typeof KeyEntry>;

export const FollowEvidenceReference = z.object({
  /** The named, citable reference set the follow_evidence profile is tied to. */
  name: z.string().min(1),
  description: z.string().optional(),
});

/** data/key/key.yaml */
export const AnswerKey = z
  .object({
    version: SemVer,
    follow_evidence_reference: FollowEvidenceReference.optional(),
    entries: z.array(KeyEntry),
  })
  .superRefine((k, ctx) => {
    const seen = new Set<string>();
    for (const e of k.entries) {
      const key = `${e.issue}/${e.profile}`;
      if (seen.has(key)) ctx.addIssue({ code: "custom", message: `duplicate key entry ${key}` });
      seen.add(key);
    }
    if (k.entries.some((e) => e.profile === "follow_evidence") && !k.follow_evidence_reference)
      ctx.addIssue({ code: "custom", message: "follow_evidence entries need a named follow_evidence_reference" });
  });
export type AnswerKey = z.infer<typeof AnswerKey>;
