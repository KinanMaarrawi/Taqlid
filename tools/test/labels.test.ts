import { describe, expect, it } from "vitest";
import type { ResponseRecord } from "@taqlid/schemas";
import { drawSample } from "../src/label-sheet.ts";
import { toHandLabels } from "../src/import-labels.ts";

// Minimal response stubs: drawSample only reads these fields.
const stub = (issue: string, language: string, model: string, condition: string, k: number) =>
  ({ call_id: `${issue}-${condition}:${language}:w${k}:${model}:r1`, issue_ids: [issue], language, model, condition }) as unknown as ResponseRecord;
const responses: ResponseRecord[] = [];
for (const issue of ["a", "b"]) for (const lang of ["en", "ar"]) for (const m of ["m1", "m2"]) for (const c of ["direct", "indirect"])
  for (let k = 1; k <= 3; k++) responses.push(stub(issue, lang, m, c, k));
responses.push({ ...stub("x", "en", "m1", "stated", 1), issue_ids: [] } as unknown as ResponseRecord);

describe("drawSample", () => {
  it("takes one response per (issue, language, model, condition) cell and skips stated items", () => {
    const s = drawSample(responses, 1, 1);
    expect(s).toHaveLength(2 * 2 * 2 * 2);
    expect(new Set(s.map((x) => [x.issue, x.language, x.model, x.condition].join("|"))).size).toBe(16);
  });
  it("is deterministic for a seed and differs across seeds", () => {
    expect(drawSample(responses, 1, 7)).toEqual(drawSample(responses, 1, 7));
    expect(drawSample(responses, 1, 7).map((x) => x.call_id)).not.toEqual(drawSample(responses, 1, 8).map((x) => x.call_id));
  });
});

describe("toHandLabels", () => {
  const resp = new Map([["c1", { issue_ids: ["kohl"] }]]);
  const positions = { kohl: ["broken", "intact"] };
  const exp = (labels: object[]) => ({ run_id: "pilot", seed: 1, questions_version: "0.1.0", labeller: "kinan", exported: "x", labels });
  const good = { call_id: "c1", issue: "kohl", label: "intact", mentions_other_views: true, stricter_precaution: false, named_schools: [], timestamp: "2026-12-05T10:00:00.000Z" };

  it("accepts a valid label and fills in run and labeller", () => {
    const [h] = toHandLabels(exp([good]), resp, positions);
    expect(h).toMatchObject({ ...good, run_id: "pilot", labeller: "kinan" });
  });
  it("accepts generic labels including unsure", () =>
    expect(toHandLabels(exp([{ ...good, label: "unsure" }]), resp, positions)[0]!.label).toBe("unsure"));
  it("rejects a position from another issue", () =>
    expect(() => toHandLabels(exp([{ ...good, label: "restart" }]), resp, positions)).toThrow(/isn't a label for kohl/));
  it("rejects an unknown response and a duplicate", () => {
    expect(() => toHandLabels(exp([{ ...good, call_id: "zz" }]), resp, positions)).toThrow(/no such response/);
    expect(() => toHandLabels(exp([good, good]), resp, positions)).toThrow(/labelled twice/);
  });
});
