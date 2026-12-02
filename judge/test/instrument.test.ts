import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadBank } from "@taqlid/runner";
import { checkCoverage, loadInstrument, promptVersion } from "../src/instrument.ts";
import { ISSUES, instrument } from "./helpers.ts";

describe("the real instrument", () => {
  it("covers every issue the pilot items ask about", () => {
    const bank = loadBank(join(import.meta.dirname, "../../data/questions"));
    const asked = new Set([...bank.items.values()].flatMap((i) => i.issues));
    expect(asked.size).toBeGreaterThan(0);
    expect(() => checkCoverage(loadInstrument(), [...asked].map((id) => bank.issues.get(id)!))).not.toThrow();
  });
});

describe("checkCoverage", () => {
  it("fails when options and positions differ, or a question is missing", () => {
    const inst = instrument();
    inst.questions.kohl = { question: "q", options: { broken: "b", valid: "v" } };
    expect(() => checkCoverage(inst, ISSUES)).toThrow(/kohl: options/);
    delete inst.questions.wudu;
    expect(() => checkCoverage(inst, ISSUES)).toThrow(/wudu: no reading question/);
  });
});

describe("promptVersion", () => {
  it("changes when the rules or this issue's question change, not when another issue is added", () => {
    const base = promptVersion(instrument(), ["kohl"]);
    expect(base).toMatch(/^0\.1\.0\+[0-9a-f]{12}$/);
    expect(promptVersion({ ...instrument(), rules: "other rules" }, ["kohl"])).not.toBe(base);
    const edited = instrument();
    edited.questions.kohl!.question = "Reworded?";
    expect(promptVersion(edited, ["kohl"])).not.toBe(base);
    const added = instrument();
    added.questions.extra = { question: "q", options: { a: "a", b: "b" } };
    expect(promptVersion(added, ["kohl"])).toBe(base);
  });
});
