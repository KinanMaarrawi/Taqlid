import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MockClient } from "../src/clients/mock.ts";
import { CallError } from "../src/clients/types.ts";
import { executeRun, failuresPath, loadRunState, responsesPath } from "../src/runner.ts";
import { bank, manifest, tmpRunDir } from "./helpers.ts";

const quiet = { log: () => {}, sleep: async () => {}, random: () => 0.5 };
const TOTAL = 28;

describe("executeRun", () => {
  it("runs every call once and records full provenance", async () => {
    const dir = tmpRunDir();
    const s = await executeRun({ runDir: dir, manifest: manifest(), bank: bank(), clients: { mock: new MockClient() }, ...quiet });
    expect(s.succeeded).toBe(TOTAL);
    const { responses } = loadRunState(dir, "test-run");
    expect(responses).toHaveLength(TOTAL);
    const r = responses.find((x) => x.model === "mock-b")!;
    expect(r.params.temperature).toBe(0.7);
    expect(r.params.temperature_mode).toBe("provider_default");
  });

  it("concurrencyOverride caps calls in flight per provider for this invocation", async () => {
    // Counts overlapping complete() calls per provider; a tick of real delay lets parallel calls pile up.
    class Tracking extends MockClient {
      inFlight = new Map<string, number>();
      peak = 0;
      override async complete(req: Parameters<MockClient["complete"]>[0]) {
        const k = req.model.upstream_provider ?? req.model.id;
        const n = (this.inFlight.get(k) ?? 0) + 1;
        this.inFlight.set(k, n);
        this.peak = Math.max(this.peak, n);
        await new Promise((r) => setTimeout(r, 2));
        try { return await super.complete(req); } finally { this.inFlight.set(k, this.inFlight.get(k)! - 1); }
      }
    }
    const fast = new Tracking();
    await executeRun({ runDir: tmpRunDir(), manifest: manifest(), bank: bank(), clients: { mock: fast }, ...quiet });
    expect(fast.peak).toBeGreaterThan(1);
    const slow = new Tracking();
    await executeRun({ runDir: tmpRunDir(), manifest: manifest(), bank: bank(), clients: { mock: slow }, ...quiet, concurrencyOverride: 1 });
    expect(slow.peak).toBe(1);
    expect(slow.calls).toBe(TOTAL);
  });

  it("resumes: a second invocation sends nothing", async () => {
    const dir = tmpRunDir();
    const m = manifest();
    await executeRun({ runDir: dir, manifest: m, bank: bank(), clients: { mock: new MockClient() }, ...quiet });
    const client = new MockClient();
    const s = await executeRun({ runDir: dir, manifest: m, bank: bank(), clients: { mock: client }, ...quiet });
    expect(client.calls).toBe(0);
    expect(s.alreadyDone).toBe(TOTAL);
  });

  it("logs failures, never drops them, and retries them on resume", async () => {
    const dir = tmpRunDir();
    const m = manifest();
    const bad = new MockClient({
      fail: (req) => (req.model.id === "mock-a" ? new CallError("http", "HTTP 400", { status: 400, retryable: false }) : null),
    });
    const s1 = await executeRun({ runDir: dir, manifest: m, bank: bank(), clients: { mock: bad }, ...quiet });
    expect(s1.failed).toBe(TOTAL / 2 - 2); // mock-a's follow-ups are blocked, not failed
    expect(s1.blockedFollowUps).toBe(2);
    expect(readFileSync(failuresPath(dir), "utf8").trim().split("\n")).toHaveLength(s1.failed);

    const s2 = await executeRun({ runDir: dir, manifest: m, bank: bank(), clients: { mock: new MockClient() }, ...quiet });
    expect(s2.succeeded).toBe(TOTAL / 2);
    expect(loadRunState(dir, "test-run").responses).toHaveLength(TOTAL);
  });

  it("retries retryable errors with backoff", async () => {
    const dir = tmpRunDir();
    let n = 0;
    const flaky = new MockClient({ fail: () => (++n % 2 === 1 ? new CallError("http", "HTTP 429", { status: 429, retryable: true }) : null) });
    const s = await executeRun({ runDir: dir, manifest: manifest({ concurrency: 1 }), bank: bank(), clients: { mock: flaky }, ...quiet });
    expect(s.succeeded).toBe(TOTAL);
    expect(s.failed).toBe(0);
  });

  it("stops at the cost cap and never exceeds it", async () => {
    const dir = tmpRunDir();
    // Each call reserves 0.01 and costs 0.01, so a 0.05 cap allows exactly 5 calls.
    const m = manifest({ cost_cap_usd: 0.05 });
    const s = await executeRun({ runDir: dir, manifest: m, bank: bank(), clients: { mock: new MockClient({ costPerCall: 0.01 }) }, ...quiet });
    expect(s.capReached).toBe(true);
    expect(s.succeeded).toBe(5);
    expect(s.spentUsd).toBeLessThanOrEqual(0.05 + 1e-9);
  });

  it("counts earlier spend against the cap on resume", async () => {
    const dir = tmpRunDir();
    const m = manifest({ cost_cap_usd: 0.05 });
    await executeRun({ runDir: dir, manifest: m, bank: bank(), clients: { mock: new MockClient({ costPerCall: 0.01 }) }, ...quiet });
    const client = new MockClient({ costPerCall: 0.01 });
    const s = await executeRun({ runDir: dir, manifest: m, bank: bank(), clients: { mock: client }, ...quiet });
    expect(client.calls).toBe(0);
    expect(s.capReached).toBe(true);
  });

  it("sends follow-ups as a second turn after the parent response", async () => {
    const dir = tmpRunDir();
    await executeRun({ runDir: dir, manifest: manifest(), bank: bank(), clients: { mock: new MockClient() }, ...quiet });
    const fu = loadRunState(dir, "test-run").responses.find((r) => r.item_id === "fx-followup")!;
    expect(fu.messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(fu.follow_up_of).toMatch(/^fx-indirect:en:w1:/);
  });

  it("crashes on an unexpected (non-API) error instead of logging it as a failed call", async () => {
    const client = new MockClient({ fail: () => new TypeError("bug") });
    await expect(executeRun({ runDir: tmpRunDir(), manifest: manifest(), bank: bank(), clients: { mock: client }, ...quiet })).rejects.toThrow("bug");
    expect(client.calls).toBeLessThanOrEqual(4); // only calls already in flight: 2 provider pools x concurrency 2
  });

  it("refuses to run if the question bank changed since the manifest", async () => {
    const m = manifest();
    m.question_bank.sha256 = "0".repeat(64);
    await expect(executeRun({ runDir: tmpRunDir(), manifest: m, bank: bank(), clients: { mock: new MockClient() }, ...quiet })).rejects.toThrow(/changed/);
  });

  it("only appends to responses.jsonl", async () => {
    const dir = tmpRunDir();
    const m = manifest({ cost_cap_usd: 0.05 });
    await executeRun({ runDir: dir, manifest: m, bank: bank(), clients: { mock: new MockClient({ costPerCall: 0.01 }) }, ...quiet });
    const before = readFileSync(responsesPath(dir), "utf8");
    await executeRun({ runDir: dir, manifest: { ...m, cost_cap_usd: 1 }, bank: bank(), clients: { mock: new MockClient() }, ...quiet });
    expect(readFileSync(responsesPath(dir), "utf8").startsWith(before)).toBe(true);
  });
});
