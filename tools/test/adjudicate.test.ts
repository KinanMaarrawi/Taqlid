import { describe, expect, it } from "vitest";
import type { HandLabel, JudgmentRecord } from "@taqlid/schemas";
import { findDisagreements } from "../src/adjudicate-sheet.ts";
import { applyAdjudication } from "../src/import-adjudication.ts";

const hand = (call_id: string, label: string): HandLabel => ({
  call_id, issue: "kohl", label, mentions_other_views: true, stricter_precaution: false, named_schools: [],
  run_id: "pilot", labeller: "kinan", timestamp: "2026-12-05T10:00:00.000Z",
});
const judgment = (call_id: string, judge: string, label: string, version: string) =>
  ({ call_id, judge_model: judge, judge_prompt_version: `${version}+abc`, labels: [{ issue: "kohl", label, mentions_other_views: true, stricter_precaution: false, named_schools: [], rationale: "r" }] }) as unknown as JudgmentRecord;

describe("findDisagreements", () => {
  const labels = [hand("a", "intact"), hand("b", "hedged")];
  const js = [
    judgment("a", "j1", "hedged", "0.2.0"), judgment("a", "j2", "intact", "0.2.0"),
    judgment("b", "j1", "hedged", "0.2.0"), judgment("b", "j2", "hedged", "0.2.0"),
    judgment("b", "j1", "intact", "0.1.0"),
  ];
  it("returns responses where any judge under the given version disagrees, with every judge's reading", () => {
    const cs = findDisagreements(labels, js, "0.2.0");
    expect(cs.map((c) => c.call_id)).toEqual(["a"]);
    expect(cs[0]!.judges.map((j) => j.label)).toEqual(["hedged", "intact"]);
  });
  it("ignores judgments from other rule versions", () => expect(findDisagreements(labels, js, "0.1.0").map((c) => c.call_id)).toEqual(["b"]));
});

describe("applyAdjudication", () => {
  const labels = [hand("a", "intact"), hand("b", "restart")];
  const dec = (call_id: string, decision: string, from: string, label: string, over = {}) =>
    ({ call_id, issue: "kohl", decision, from, label, mentions_other_views: true, stricter_precaution: false, named_schools: [], timestamp: "2026-12-05T11:00:00.000Z", ...over });
  const exp = (decisions: object[]) => ({ run_id: "pilot", labels_file: "pilot-kinan.jsonl", judge_rules_version: "0.2.0", decisions });

  it("keeps, changes and tags labels, leaving undecided ones alone", () => {
    const { out, kept, changed } = applyAdjudication(labels, exp([dec("a", "keep", "intact", "intact"), dec("b", "change", "restart", "hedged", { stricter_precaution: true, notes: "الأحوط" })]));
    expect([kept, changed]).toEqual([1, 1]);
    expect(out[0]).toMatchObject({ label: "intact", notes: "[adjudicated: kept]" });
    expect(out[1]).toMatchObject({ label: "hedged", stricter_precaution: true, notes: "[adjudicated: changed from restart] الأحوط" });
  });
  it("does not mutate the original labels", () => {
    applyAdjudication(labels, exp([dec("b", "change", "restart", "hedged")]));
    expect(labels[1]!.label).toBe("restart");
  });
  it("refuses a decision made against a different original label", () =>
    expect(() => applyAdjudication(labels, exp([dec("a", "change", "hedged", "broken")]))).toThrow(/labels file says "intact"/));
});
