import { describe, expect, it } from "vitest";
import { JudgeFailureRecord, JudgmentRecord } from "@taqlid/schemas";
import { readJsonl } from "@taqlid/runner";
import { executeJudging, judgeFailuresPath, judgmentsPath } from "../src/judge.ts";
import { FakeJudge, config, instrument, issueMap, reply, response, runDirWith } from "./helpers.ts";

const opts = (runDir: string, client: FakeJudge, over: Partial<Parameters<typeof executeJudging>[0]> = {}) => ({
  runDir, runId: "test-run", config: config(), issues: issueMap(), instrument: instrument(),
  clients: { mock: client }, log: () => {}, sleep: async () => {}, random: () => 0.5, ...over,
});

describe("executeJudging", () => {
  const responses = [
    response({ call_id: "r1", model_family: "fam-a" }),
    response({ call_id: "r2", model_family: "fam-c", issue_ids: ["wudu"], item_id: "wudu-indirect" }),
    response({ call_id: "r3", issue_ids: [], condition: "stated", prompt_type: "stated_question", item_id: "stated" }),
  ];

  it("judges each response with two judges outside its family and skips stated responses", async () => {
    const dir = runDirWith(responses);
    const s = await executeJudging(opts(dir, new FakeJudge()));
    expect(s).toMatchObject({ succeeded: 4, failed: 0, skippedNoIssues: 1 });
    const pairs = readJsonl(judgmentsPath(dir), JudgmentRecord).map((j) => `${j.call_id}:${j.judge_model}`).sort();
    expect(pairs).toEqual(["r1:judge-b", "r1:judge-c", "r2:judge-a", "r2:judge-b"]);
  });

  it("judges only the listed responses when onlyCalls is set", async () => {
    const dir = runDirWith(responses);
    const s = await executeJudging(opts(dir, new FakeJudge(), { onlyCalls: new Set(["r2"]) }));
    expect(s.succeeded).toBe(2);
    expect(new Set(readJsonl(judgmentsPath(dir), JudgmentRecord).map((j) => j.call_id))).toEqual(new Set(["r2"]));
  });

  it("resumes without redoing work, and re-judges only when the instrument changes", async () => {
    const dir = runDirWith(responses);
    const client = new FakeJudge();
    await executeJudging(opts(dir, client));
    const again = await executeJudging(opts(dir, client));
    expect(again).toMatchObject({ succeeded: 0, alreadyDone: 4 });
    expect(client.calls).toHaveLength(4);

    const reworded = instrument();
    reworded.questions.kohl!.question = "Reworded?";
    const s = await executeJudging(opts(dir, client, { instrument: reworded }));
    expect(s).toMatchObject({ succeeded: 2, alreadyDone: 2 }); // only the kohl response is redone
  });

  it("asks again after an unreadable reply and charges both attempts", async () => {
    const dir = runDirWith([responses[0]!]);
    const seen = new Set<string>();
    const client = new FakeJudge((p, _n, req) => {
      const key = `${req.model.id}|${p}`; // two judges can get byte-identical prompts
      return seen.has(key) ? reply(p, "intact") : (seen.add(key), "sorry, not JSON");
    });
    const s = await executeJudging(opts(dir, client));
    expect(s).toMatchObject({ succeeded: 2, failed: 0 });
    const costs = readJsonl(judgmentsPath(dir), JudgmentRecord).map((j) => j.cost_usd);
    expect(costs).toEqual([0.02, 0.02]); // each judge needed a second attempt
  });

  it("records a failure when every attempt is unreadable", async () => {
    const dir = runDirWith([responses[0]!]);
    const s = await executeJudging(opts(dir, new FakeJudge(() => "not JSON")));
    expect(s).toMatchObject({ succeeded: 0, failed: 2 });
    const f = readJsonl(judgeFailuresPath(dir), JudgeFailureRecord);
    expect(f.map((x) => [x.error.kind, x.attempts, x.cost_usd])).toEqual([["invalid_output", 3, 0.03], ["invalid_output", 3, 0.03]]);
  });

  it("stops at the cost cap, counting spend from earlier sessions", async () => {
    const dir = runDirWith(responses);
    const s = await executeJudging(opts(dir, new FakeJudge(), { config: config({ cost_cap_usd: 0.025, concurrency: 1 }) }));
    expect(s).toMatchObject({ succeeded: 2, capReached: true });
    const next = await executeJudging(opts(dir, new FakeJudge(), { config: config({ cost_cap_usd: 0.025, concurrency: 1 }) }));
    expect(next.succeeded).toBe(0);
  });

  it("refuses to start when an issue has no reading question", async () => {
    const dir = runDirWith(responses);
    const inst = instrument();
    delete inst.questions.wudu;
    await expect(executeJudging(opts(dir, new FakeJudge(), { instrument: inst }))).rejects.toThrow(/wudu: no reading question/);
  });
});
