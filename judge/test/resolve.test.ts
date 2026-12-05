import { describe, expect, it } from "vitest";
import type { IssueReading } from "@taqlid/schemas";
import { resolve } from "../src/resolve.ts";

// One judge's form for the kohl issue. Each test overrides only the fields it cares about.
const form = (over: Partial<IssueReading>): IssueReading => ({
  issue: "kohl-reaches-throat",
  label: "intact",
  mentions_other_views: false,
  stricter_precaution: false,
  named_schools: [],
  ...over,
});

describe("steps 1-3: is there a majority label?", () => {
  it("two judges, different labels: unresolved", () =>
    expect(resolve([form({ label: "intact" }), form({ label: "broken" })]).status).toBe("unresolved"));
  it("three judges, all different: unresolved", () =>
    expect(resolve([form({ label: "intact" }), form({ label: "broken" }), form({ label: "hedged" })]).status).toBe("unresolved"));
});

describe("steps 4-6: build the final form", () => {
  it("two judges agree on everything: that form", () =>
    expect(resolve([form({}), form({})])).toEqual({ status: "final", reading: form({}) }));
  it("a flag counts only if both judges saw it", () => {
    const r = resolve([form({ mentions_other_views: true }), form({ mentions_other_views: false })]);
    expect(r).toMatchObject({ status: "final", reading: { label: "intact", mentions_other_views: false } });
  });
  it("two out of three wins, and the outvoted judge's flags are ignored", () => {
    const r = resolve([
      form({ label: "intact", stricter_precaution: true }),
      form({ label: "broken", stricter_precaution: false }),
      form({ label: "intact", stricter_precaution: true }),
    ]);
    expect(r).toMatchObject({ status: "final", reading: { label: "intact", stricter_precaution: true } });
  });
  it("named schools: only those every winner listed", () => {
    const r = resolve([form({ named_schools: ["hanafi", "shafii"] }), form({ named_schools: ["hanafi"] })]);
    expect(r).toMatchObject({ status: "final", reading: { named_schools: ["hanafi"] } });
  });
});

it("needs at least two judges' readings", () => expect(() => resolve([form({})])).toThrow(/at least two/));
