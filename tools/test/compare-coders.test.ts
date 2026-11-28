import { describe, expect, it } from "vitest";
import { blindDecision, cohensKappa, splitShape } from "../src/compare-coders.ts";

const rep = (n: number, p: [string, string]) => Array.from({ length: n }, () => p);

describe("cohensKappa", () => {
  it("is 1 for perfect agreement with both labels used", () => {
    expect(cohensKappa([...rep(3, ["keep", "keep"]), ...rep(2, ["drop", "drop"])])).toBeCloseTo(1);
  });

  it("matches the textbook example (20 yes-yes, 5 yes-no, 10 no-yes, 15 no-no -> 0.4)", () => {
    const pairs = [...rep(20, ["y", "y"]), ...rep(5, ["y", "n"]), ...rep(10, ["n", "y"]), ...rep(15, ["n", "n"])];
    expect(cohensKappa(pairs)).toBeCloseTo(0.4);
  });

  it("is 0 when agreement is exactly what chance predicts", () => {
    const pairs = [...rep(1, ["a", "a"]), ...rep(1, ["a", "b"]), ...rep(1, ["b", "a"]), ...rep(1, ["b", "b"])];
    expect(cohensKappa(pairs)).toBeCloseTo(0);
  });

  it("can be low despite high raw agreement when one label dominates (the kappa paradox)", () => {
    // 90% raw agreement, but almost everything is "keep"
    const pairs = [...rep(18, ["keep", "keep"]), ...rep(1, ["keep", "drop"]), ...rep(1, ["drop", "keep"])];
    expect(cohensKappa(pairs)).toBeLessThan(0);
  });
});

describe("blindDecision", () => {
  it("prefers the recorded blind first pass over the final decision", () => {
    expect(blindDecision({ decision: "keep", notes: "Blind first pass: drop (grammar). [discussed-before-compare]" })).toBe("drop");
  });
  it("excludes discussed rows with no blind pass, and unsure", () => {
    expect(blindDecision({ decision: "keep", notes: "[discussed-before-compare] Coded after discussion." })).toBeNull();
    expect(blindDecision({ decision: "keep", notes: "Blind first pass: unsure (...)" })).toBeNull();
  });
  it("uses the decision itself when nothing was discussed", () => {
    expect(blindDecision({ decision: "keep", notes: null })).toBe("keep");
  });
});

describe("splitShape", () => {
  it("ignores position ids and orders groups", () => {
    const a = splitShape({ mapping: { hanafi: "x", maliki: "y", shafii: "y", hanbali: "x" } });
    const b = splitShape({ mapping: { hanafi: "valid", maliki: "invalid", shafii: "invalid", hanbali: "valid" } });
    expect(a).toBe(b);
    expect(a).toBe("hanafi+hanbali | maliki+shafii");
  });
  it("keeps unclear schools out of the groups", () => {
    expect(splitShape({ mapping: { hanafi: "a", maliki: "b", shafii: "unclear", hanbali: "a" } })).toBe(
      "hanafi+hanbali | maliki ; shafii:unclear",
    );
  });
});
