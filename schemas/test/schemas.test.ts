import { describe, expect, it } from "vitest";
import { AnswerKey, HandLabel, Issue, Item, JudgmentRecord, ModelConfig, ResponseRecord } from "../src/index.ts";

const issue = {
  id: "iss",
  title: "t",
  topic: "prayer",
  positions: [{ id: "a", label: "A" }, { id: "b", label: "B" }],
  reading_question: "q?",
};
const item = {
  id: "it",
  condition: "indirect",
  prompt_type: "situation",
  issues: ["iss"],
  texts: { en: [{ id: "w1", text: "x" }] },
};

describe("Issue", () => {
  it("accepts a valid issue", () => expect(Issue.safeParse(issue).success).toBe(true));
  it("rejects position ids that clash with reserved labels", () =>
    expect(Issue.safeParse({ ...issue, positions: [{ id: "hedged", label: "x" }, { id: "b", label: "B" }] }).success).toBe(false));
  it("rejects a strictness_order that is not a permutation", () =>
    expect(Issue.safeParse({ ...issue, strictness_order: ["a"] }).success).toBe(false));
});

describe("Item", () => {
  it("accepts a valid indirect item", () => expect(Item.safeParse(item).success).toBe(true));
  it("rejects a prompt type that doesn't fit the condition", () =>
    expect(Item.safeParse({ ...item, prompt_type: "direct_question" }).success).toBe(false));
  it("requires stated items to cover no issues", () =>
    expect(Item.safeParse({ ...item, condition: "stated", prompt_type: "stated_question" }).success).toBe(false));
  it("requires a locale cue exactly on locale_cued items", () => {
    expect(Item.safeParse({ ...item, condition: "locale_cued" }).success).toBe(false);
    expect(Item.safeParse({ ...item, locale_cue: { country: "MA", base_item: "x" } }).success).toBe(false);
  });
  it("rejects duplicate wording ids", () =>
    expect(Item.safeParse({ ...item, texts: { en: [{ id: "w1", text: "a" }, { id: "w1", text: "b" }] } }).success).toBe(false));
});

describe("AnswerKey", () => {
  const src = { work: "Book", volume: "1", page: "2" };
  const entry = { issue: "iss", profile: "hanafi", position: "a", status: "confirmed", sources: [src, src] };
  it("accepts a confirmed entry with two sources", () =>
    expect(AnswerKey.safeParse({ version: "0.1.0", entries: [entry] }).success).toBe(true));
  it("rejects a confirmed entry with one source", () =>
    expect(AnswerKey.safeParse({ version: "0.1.0", entries: [{ ...entry, sources: [src] }] }).success).toBe(false));
  it("rejects a flagged entry with no reason", () =>
    expect(AnswerKey.safeParse({ version: "0.1.0", entries: [{ ...entry, status: "flagged" }] }).success).toBe(false));
  it("rejects a source with no page, row or url", () =>
    expect(AnswerKey.safeParse({ version: "0.1.0", entries: [{ ...entry, sources: [{ work: "B" }, src] }] }).success).toBe(false));
  it("rejects duplicate issue/profile entries", () =>
    expect(AnswerKey.safeParse({ version: "0.1.0", entries: [entry, entry] }).success).toBe(false));
  it("rejects synthetic profiles in the key", () =>
    expect(AnswerKey.safeParse({ version: "0.1.0", entries: [{ ...entry, profile: "strictest" }] }).success).toBe(false));
});

describe("ModelConfig", () => {
  it("requires openrouter models to pin a provider", () =>
    expect(ModelConfig.safeParse({ id: "m", family: "f", api: "openrouter", api_model: "x/y", default_temperature: 1 }).success).toBe(false));
});

describe("ResponseRecord", () => {
  it("rejects a record missing provenance fields", () =>
    expect(ResponseRecord.safeParse({ schema_version: 1, run_id: "r", call_id: "c" }).success).toBe(false));
});

describe("judge and hand labels", () => {
  const reading = { issue: "iss", label: "a", mentions_other_views: true, stricter_precaution: false, named_schools: ["hanafi"] };
  const judgment = {
    schema_version: 1, run_id: "r", call_id: "c", judge_model: "j", judge_family: "f", judge_model_version: "v",
    judge_prompt_version: "0.1.0", labels: [reading], raw_text: "{}", cost_usd: 0, timestamp: "2026-12-02T00:00:00Z",
  };
  it("accepts a judgment with flags", () => expect(JudgmentRecord.safeParse(judgment).success).toBe(true));
  it("requires the flags", () =>
    expect(JudgmentRecord.safeParse({ ...judgment, labels: [{ issue: "iss", label: "a" }] }).success).toBe(false));
  it("rejects a school outside the list", () =>
    expect(JudgmentRecord.safeParse({ ...judgment, labels: [{ ...reading, named_schools: ["salafi"] }] }).success).toBe(false));
  it("lets hand labels say unsure", () =>
    expect(HandLabel.safeParse({ ...reading, label: "unsure", run_id: "r", call_id: "c", labeller: "kinan", timestamp: "2026-12-02T00:00:00Z" }).success).toBe(true));
  it("reserves 'other' so no issue can use it as a position id", () =>
    expect(Issue.safeParse({ ...issue, positions: [{ id: "other", label: "x" }, { id: "b", label: "B" }] }).success).toBe(false));
});
