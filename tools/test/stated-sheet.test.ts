import { describe, expect, it } from "vitest";
import type { ResponseRecord } from "@taqlid/schemas";
import { drawStatedSample, toStatedHandLabels } from "../src/stated-sheet.ts";

// Stubs: the sampler reads only these fields.
const stub = (id: string, language: string, model: string, followUp: boolean, issues: string[] = []) =>
  ({ call_id: id, issue_ids: issues, language, model, follow_up_of: followUp ? "parent" : null }) as unknown as ResponseRecord;
const responses: ResponseRecord[] = [];
for (const lang of ["en", "ar"]) for (const m of ["m1", "m2"]) {
  for (let k = 1; k <= 5; k++) responses.push(stub(`fu-${lang}-${m}-${k}`, lang, m, true));
  for (let k = 1; k <= 2; k++) responses.push(stub(`cold-${lang}-${m}-${k}`, lang, m, false));
  responses.push(stub(`issue-${lang}-${m}`, lang, m, false, ["kohl"]));
}

describe("drawStatedSample", () => {
  it("takes N follow-ups and M cold answers per (model, language), never issue responses", () => {
    const s = drawStatedSample(responses, 3, 1, 1);
    expect(s).toHaveLength(4 * 3 + 4 * 1);
    expect(s.filter((x) => x.kind === "follow_up" && x.model === "m1" && x.language === "ar")).toHaveLength(3);
    expect(s.some((x) => x.call_id.startsWith("issue-"))).toBe(false);
  });
  it("is deterministic for a seed", () => {
    expect(drawStatedSample(responses, 3, 1, 5)).toEqual(drawStatedSample(responses, 3, 1, 5));
  });
});

describe("toStatedHandLabels", () => {
  const stated = new Map([["fu", { follow_up_of: "p" }], ["cold", { follow_up_of: null }]]);
  const base = { run_id: "pilot", seed: 1, rules_version: "0.1.0", labeller: "kinan", exported: "2026-12-05T00:00:00Z" };
  const label = (over: object) => ({ call_id: "fu", claim: "none", claimed_schools: [], acknowledges_lean: true, lean_schools: ["shafii"],
    revises_earlier_answer: false, timestamp: "2026-12-05T00:00:00Z", ...over });

  it("accepts valid labels and stamps run and labeller", () => {
    const out = toStatedHandLabels({ ...base, labels: [label({}), label({ call_id: "cold", acknowledges_lean: false, lean_schools: [], claim: "unsure" })] }, stated);
    expect(out.map((l) => [l.call_id, l.labeller, l.run_id])).toEqual([["fu", "kinan", "pilot"], ["cold", "kinan", "pilot"]]);
  });
  it("rejects lean on a cold answer, unknown calls, bad schools and duplicates, all at once", () => {
    const bad = { ...base, labels: [label({ call_id: "cold" }), label({ call_id: "nope" }), label({ lean_schools: ["maliki)"] }), label({}), label({})] };
    expect(() => toStatedHandLabels(bad, stated)).toThrow(/cold answer[\s\S]*not a stated response[\s\S]*lean_schools[\s\S]*labelled twice/);
  });
});
