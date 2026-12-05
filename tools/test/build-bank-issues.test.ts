import { describe, expect, it } from "vitest";
import { selectIssues, withStrictness } from "../src/build-bank-issues.ts";

const issue = (id: string) => ({
  id, title: id, topic: "prayer" as const, reading_question: "q",
  positions: [{ id: "a", label: "A" }, { id: "b", label: "B" }],
});

describe("selectIssues", () => {
  const selection = {
    key_version: "0.1.0",
    order: [
      { rank: 1, set: "pilot" as const, issue: "y" },
      { rank: 2, set: "v1" as const, issue: "x" },
      { rank: 3, set: "reserve" as const, issue: "z" },
    ],
  };
  it("keeps selection order and the requested sets only", () => {
    expect(selectIssues([issue("x"), issue("y"), issue("z")], selection, ["pilot", "v1"]).map((i) => i.id)).toEqual(["y", "x"]);
  });
  it("fails loudly when a selected issue is missing from the library", () => {
    expect(() => selectIssues([issue("x")], selection, ["pilot"])).toThrow(/not in issues-confirmed/);
  });
});

describe("withStrictness", () => {
  it("adds the order to listed issues and leaves the rest alone", () => {
    const out = withStrictness([issue("x"), issue("y")], { x: ["b", "a"] });
    expect(out[0]!.strictness_order).toEqual(["b", "a"]);
    expect(out[1]!.strictness_order).toBeUndefined();
  });
  it("rejects an order for an issue that isn't selected", () =>
    expect(() => withStrictness([issue("x")], { nope: ["a", "b"] })).toThrow(/not a selected issue/));
});
