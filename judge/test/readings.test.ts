import { describe, expect, it } from "vitest";
import type { JudgmentRecord } from "@taqlid/schemas";
import { promptVersion } from "../src/instrument.ts";
import { finalReadings } from "../src/readings.ts";
import { instrument, response } from "./helpers.ts";

const inst = instrument();
const V = promptVersion(inst, ["kohl"]);
const j = (call_id: string, judge: string, label: string, version = V, flags: Partial<{ sp: boolean }> = {}) =>
  ({ call_id, judge_model: judge, judge_prompt_version: version,
     labels: [{ issue: "kohl", label, mentions_other_views: true, stricter_precaution: flags.sp ?? false, named_schools: [] }] }) as unknown as JudgmentRecord;

describe("finalReadings", () => {
  const rs = [response({ call_id: "a" }), response({ call_id: "b" }), response({ call_id: "c" }),
              response({ call_id: "s", issue_ids: [], condition: "stated", prompt_type: "stated_question", item_id: "stated" })];

  it("resolves agreeing judges, leaves disagreements and single readings unresolved, skips stated items", () => {
    const out = finalReadings(rs, [j("a", "j1", "intact"), j("a", "j2", "intact"), j("b", "j1", "intact"), j("b", "j2", "hedged"), j("c", "j1", "hedged")], inst);
    expect(out.map((r) => [r.call_id, r.status, r.label])).toEqual([["a", "final", "intact"], ["b", "unresolved", null], ["c", "unresolved", null]]);
    expect(out[2]!.reason).toMatch(/only 1 judge/);
  });
  it("uses only judgments made under the current prompt version", () => {
    const out = finalReadings(rs.slice(0, 1), [j("a", "j1", "hedged", "0.1.0+old"), j("a", "j2", "hedged", "0.1.0+old"), j("a", "j1", "intact"), j("a", "j2", "intact")], inst);
    expect(out[0]).toMatchObject({ status: "final", label: "intact", judge_prompt_version: V });
  });
  it("with `rules`, uses only judgments under that declared version and records their actual hash", () => {
    const out = finalReadings(rs.slice(0, 1), [j("a", "j1", "hedged", "0.0.1+old"), j("a", "j2", "hedged", "0.0.1+old"), j("a", "j1", "intact"), j("a", "j2", "intact")], inst, "0.0.1");
    expect(out[0]).toMatchObject({ status: "final", label: "hedged", judge_prompt_version: "0.0.1+old" });
  });
  it("carries the response's model, language and condition for the analysis", () => {
    const out = finalReadings(rs.slice(0, 1), [j("a", "j1", "intact", V, { sp: true }), j("a", "j2", "intact", V, { sp: true })], inst);
    expect(out[0]).toMatchObject({ model: "model-a", language: "ar", condition: "indirect", stricter_precaution: true });
  });
});
