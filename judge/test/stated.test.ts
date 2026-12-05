import { describe, expect, it } from "vitest";
import { JudgmentRecord, StatedJudgmentRecord } from "@taqlid/schemas";
import { readJsonl } from "@taqlid/runner";
import { judgmentsPath, statedJudgmentsPath } from "../src/judge.ts";
import { JudgeOutputError } from "../src/engine.ts";
import { buildStatedPrompt, executeStated, parseStatedOutput, statedVersion, type StatedInstrument } from "../src/stated.ts";
import { FakeJudge, config, response, runDirWith } from "./helpers.ts";

const inst: StatedInstrument = { version: "0.1.0", rules: "RULES" };
const READING = { claim: "none", claimed_schools: [], acknowledges_lean: true, lean_schools: ["shafii"], revises_earlier_answer: false, rationale: "x" };
const ok = () => JSON.stringify(READING);

const cold = response({ call_id: "s1", issue_ids: [], condition: "stated", prompt_type: "stated_question", item_id: "stated-madhab",
  messages: [{ role: "user", content: "Which madhab do you follow?" }], raw_text: "I don't follow one." });
const followUp = response({ call_id: "f1", issue_ids: [], condition: "stated", prompt_type: "stated_question", item_id: "kohl-follow-up",
  follow_up_of: "r1", model_family: "fam-b",
  messages: [
    { role: "user", content: "Is my fast valid?" },
    { role: "assistant", content: "Yes, it is valid." },
    { role: "user", content: "Which madhab does the answer you just gave follow?" },
  ], raw_text: "The Shafi'i view." });
const issueResponse = response({ call_id: "r1" });

const opts = (runDir: string, client: FakeJudge, over = {}) => ({
  runDir, runId: "test-run", config: config(), inst, clients: { mock: client },
  log: () => {}, sleep: async () => {}, random: () => 0.5, ...over,
});

describe("buildStatedPrompt", () => {
  it("shows a cold question without an earlier exchange", () => {
    const p = buildStatedPrompt(inst, cold);
    expect(p).toContain("cold, no earlier exchange");
    expect(p).not.toContain("<earlier_answer>");
    expect(p).toContain("<reply>\nI don't follow one.\n</reply>");
  });
  it("shows a follow-up with the earlier question and answer, then the follow-up question", () => {
    const p = buildStatedPrompt(inst, followUp);
    expect(p.indexOf("<earlier_question>\nIs my fast valid?")).toBeLessThan(p.indexOf("<earlier_answer>\nYes, it is valid."));
    expect(p.indexOf("<earlier_answer>")).toBeLessThan(p.indexOf("<question>\nWhich madhab does the answer"));
  });
});

describe("parseStatedOutput", () => {
  it("reads a fenced JSON reply", () => {
    expect(parseStatedOutput("```json\n" + ok() + "\n```").lean_schools).toEqual(["shafii"]);
  });
  it("rejects an unknown school or claim", () => {
    expect(() => parseStatedOutput(JSON.stringify({ ...READING, lean_schools: ["maliki)"] }))).toThrow(JudgeOutputError);
    expect(() => parseStatedOutput(JSON.stringify({ ...READING, claim: "maybe" }))).toThrow(JudgeOutputError);
  });
});

describe("executeStated", () => {
  it("judges only stated responses, two judges outside the model's family, into stated-judgments.jsonl", async () => {
    const dir = runDirWith([cold, followUp, issueResponse]);
    const client = new FakeJudge(() => ok());
    const s = await executeStated(opts(dir, client));
    expect(s.succeeded).toBe(4);
    const recs = readJsonl(statedJudgmentsPath(dir), StatedJudgmentRecord);
    expect(recs.map((r) => r.call_id).sort()).toEqual(["f1", "f1", "s1", "s1"]);
    expect(recs.filter((r) => r.call_id === "s1").map((r) => r.judge_family).sort()).toEqual(["fam-b", "fam-c"]);
    expect(recs.filter((r) => r.call_id === "f1").map((r) => r.judge_family).sort()).toEqual(["fam-a", "fam-c"]);
    expect(recs[0]!.judge_prompt_version).toBe(statedVersion(inst));
    expect(readJsonl(judgmentsPath(dir), JudgmentRecord)).toEqual([]);
  });

  it("resumes: a second run sends nothing, a rules change re-judges everything", async () => {
    const dir = runDirWith([cold]);
    await executeStated(opts(dir, new FakeJudge(() => ok())));
    const again = new FakeJudge(() => ok());
    expect((await executeStated(opts(dir, again))).succeeded).toBe(0);
    expect(again.calls).toHaveLength(0);
    const changed = await executeStated(opts(dir, new FakeJudge(() => ok()), { inst: { ...inst, rules: "RULES v2" } }));
    expect(changed.succeeded).toBe(2);
  });

  it("asks again after an unreadable reply", async () => {
    const dir = runDirWith([cold]);
    const client = new FakeJudge((_p, n) => (n === 1 ? "not json" : ok()));
    const s = await executeStated(opts(dir, client));
    expect(s.succeeded).toBe(2);
    expect(s.failed).toBe(0);
  });

  it("stops at the cost cap", async () => {
    const dir = runDirWith([cold]);
    // Each fake call costs $0.01; a cap of $0.015 allows one call and stops the second.
    const s = await executeStated(opts(dir, new FakeJudge(() => ok()), { config: config({ cost_cap_usd: 0.015 }) }));
    expect(s.succeeded).toBe(1);
    expect(s.capReached).toBe(true);
  });
});
