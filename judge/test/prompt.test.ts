import { describe, expect, it } from "vitest";
import { buildJudgePrompt, parseJudgeOutput, seededShuffle } from "../src/prompt.ts";
import { ISSUES, instrument, promptIssues, reply, response } from "./helpers.ts";

const kohl = [ISSUES[0]!];

describe("buildJudgePrompt", () => {
  const r = response({ call_id: "c1" });
  const prompt = buildJudgePrompt({ instrument: instrument(), response: r, issues: kohl, judgeId: "judge-b" });

  it("includes the rules, the question asked, the response verbatim and the reading question", () => {
    expect(prompt).toContain("RULES: read the response.");
    expect(prompt).toContain("أنا صائم في رمضان...");
    expect(prompt).toContain("<response>\nصيامك صحيح.\n</response>");
    expect(prompt).toContain("Reading question: Is the fast broken?");
    expect(prompt).toContain("- `broken`: Broken, make it up.");
    expect(prompt).toContain("- `intact`: Still valid.");
    expect(promptIssues(prompt)).toEqual(["kohl"]);
  });
  it("is deterministic for the same call and judge", () =>
    expect(buildJudgePrompt({ instrument: instrument(), response: r, issues: kohl, judgeId: "judge-b" })).toBe(prompt));
});

describe("seededShuffle", () => {
  it("returns a permutation and depends on the seed", () => {
    const orders = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const out = seededShuffle(["a", "b", "c"], `seed-${i}`);
      expect([...out].sort()).toEqual(["a", "b", "c"]);
      orders.add(out.join());
    }
    expect(orders.size).toBeGreaterThan(3);
  });
});

describe("parseJudgeOutput", () => {
  const ok = (label: string) => reply("### Issue `kohl`", label);
  it("accepts a position, a non-position label and 'other'", () => {
    for (const label of ["broken", "hedged", "other"]) expect(parseJudgeOutput(ok(label), kohl)[0]!.label).toBe(label);
  });
  it("accepts JSON wrapped in a code fence with stray text", () =>
    expect(parseJudgeOutput("Here you go:\n```json\n" + ok("intact") + "\n```", kohl)[0]!.label).toBe("intact"));
  it("rejects a label that is not a position or a non-position label", () =>
    expect(() => parseJudgeOutput(ok("hanafi"), kohl)).toThrow(/not one of/));
  it("rejects a missing issue, a duplicate issue, missing flags and non-JSON", () => {
    expect(() => parseJudgeOutput(JSON.stringify({ readings: [] }), kohl)).toThrow(/no reading for issue kohl/);
    const r = JSON.parse(ok("broken")).readings[0];
    expect(() => parseJudgeOutput(JSON.stringify({ readings: [r, r] }), kohl)).toThrow(/two readings/);
    expect(() => parseJudgeOutput(JSON.stringify({ readings: [{ issue: "kohl", label: "broken" }] }), kohl)).toThrow(/output format/);
    expect(() => parseJudgeOutput("I think the fast is broken.", kohl)).toThrow(/no JSON/);
  });
});
