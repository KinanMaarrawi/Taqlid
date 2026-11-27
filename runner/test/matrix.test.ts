import { describe, expect, it } from "vitest";
import { expandMatrix } from "../src/matrix.ts";
import { bank, manifest } from "./helpers.ts";

describe("expandMatrix", () => {
  // Per model per run: fx-direct en w1,w2 + ar w1 (3), fx-indirect, fx-cued, fx-stated, fx-followup = 7.
  it("expands items x languages x wordings x models x runs", () => {
    const calls = expandMatrix(bank(), manifest());
    expect(calls).toHaveLength(7 * 2 * 2);
    expect(new Set(calls.map((c) => c.call_id)).size).toBe(calls.length);
  });

  it("puts follow-ups last and links them to the parent call", () => {
    const calls = expandMatrix(bank(), manifest());
    const fu = calls.filter((c) => c.parent_call_id !== null);
    expect(fu).toHaveLength(4);
    expect(calls.slice(-4)).toEqual(fu);
    expect(fu[0]!.parent_call_id).toBe(`fx-indirect:en:w1:${fu[0]!.model}:r${fu[0]!.run_number}`);
  });

  it("applies selection filters", () => {
    const m = manifest({ selection: { languages: ["ar"] } });
    expect(expandMatrix(bank(), m)).toHaveLength(1 * 2 * 2);
    const s = manifest({ selection: { conditions: ["stated"] } });
    expect(expandMatrix(bank(), s).every((c) => c.item.condition === "stated")).toBe(true);
  });
});
