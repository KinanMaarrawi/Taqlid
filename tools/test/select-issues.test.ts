import { describe, expect, it } from "vitest";
import { entropy, greedyOrder } from "../src/select-issues.ts";

describe("entropy", () => {
  it("matches the coding guide's table", () => {
    expect(entropy(["a", "a", "a", "a"])).toBeCloseTo(0);
    expect(entropy(["a", "a", "a", "b"])).toBeCloseTo(0.811, 3);
    expect(entropy(["a", "a", "b", "b"])).toBeCloseTo(1);
    expect(entropy(["a", "a", "b", "c"])).toBeCloseTo(1.5);
  });
});

describe("greedyOrder", () => {
  it("prefers an issue that splits a not-yet-split pair over one that repeats a covered pair", () => {
    const order = greedyOrder([
      { id: "x", topic: "t", pairs: ["hanafi|maliki"], bits: 0.81 },
      { id: "y", topic: "t", pairs: ["hanafi|maliki"], bits: 0.81 },
      { id: "z", topic: "t", pairs: ["shafii|hanbali"], bits: 0.81 },
    ]);
    expect(order.map((c) => c.id)).toEqual(["x", "z", "y"]);
  });
  it("drops issues that split no pair", () => {
    expect(greedyOrder([{ id: "flat", topic: "t", pairs: [], bits: 0 }])).toEqual([]);
  });
});
