import { describe, expect, it } from "vitest";
import { assignJudges } from "../src/assign.ts";
import { config } from "./helpers.ts";

describe("assignJudges", () => {
  const pool = config().judges;
  it("skips the judged model's family and keeps pool order", () => {
    expect(assignJudges(pool, "fam-a", 2).map((j) => j.id)).toEqual(["judge-b", "judge-c"]);
    expect(assignJudges(pool, "fam-b", 2).map((j) => j.id)).toEqual(["judge-a", "judge-c"]);
    expect(assignJudges(pool, "other", 2).map((j) => j.id)).toEqual(["judge-a", "judge-b"]);
  });
  it("fails before spending when too few judges are eligible", () =>
    expect(() => assignJudges(pool.slice(0, 2), "fam-a", 2)).toThrow(/only 1 judge/));
});
