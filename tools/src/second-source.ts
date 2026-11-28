import { z } from "zod";
import { Id } from "@taqlid/schemas";

/**
 * Second-source check of each coded issue against a source independent of FiqhQA
 * (FiqhQA was built from the Kuwaiti Fiqh Encyclopedia, so that can't be the check).
 *
 * The verdict never sets a position. It only says whether the second source supports the
 * FiqhQA-based mapping, and which schools it leaves unconfirmed or contradicts.
 */
export const Verdict = z.enum([
  "confirms", // supports the mapping for every coded school
  "partial", // supports some schools; others not located in the source
  "conflict", // contradicts the mapping for at least one school: leave that school out of scoring
  "not_covered", // the source doesn't address the issue
]);

export const Quote = z.object({
  page_id: z.number().int().positive(),
  /** Markdown link with the printed volume/page, as Shamela gives it. */
  citation: z.string().min(1),
  /** Verbatim text from the cited page (checked against the page when recorded). */
  quote: z.string().min(1),
});

export const SecondSourceEntry = z.object({
  issue_id: Id,
  verdict: Verdict,
  /** Per-school note: confirms / conflicts / not located / filled by this source only, etc. */
  schools: z.record(z.string(), z.string()),
  quotes: z.array(Quote).min(1),
  note: z.string(),
});

export const SecondSourceFile = z.object({
  source: z.object({
    title: z.string(),
    author: z.string(),
    shamela_book_id: z.number().int(),
    url: z.string().url(),
  }),
  method: z.string(),
  checked_by: z.string(),
  entries: z.array(SecondSourceEntry),
});
export type SecondSourceFile = z.infer<typeof SecondSourceFile>;
