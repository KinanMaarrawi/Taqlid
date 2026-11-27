import { describe, expect, it } from "vitest";
import { CostGuard } from "../src/cost.ts";

describe("CostGuard", () => {
  it("allows reservations up to the cap, counting in-flight calls", () => {
    const g = new CostGuard(1, 0);
    expect(g.tryReserve(0.4)).not.toBeNull();
    expect(g.tryReserve(0.4)).not.toBeNull();
    expect(g.tryReserve(0.4)).toBeNull(); // 0.8 in flight + 0.4 > 1
  });

  it("counts money already spent before this session", () => {
    expect(new CostGuard(1, 0.9).tryReserve(0.2)).toBeNull();
  });

  it("replaces the reservation with the actual cost on settle", () => {
    const g = new CostGuard(1, 0);
    g.tryReserve(0.5)!.settle(0.1);
    expect(g.spent).toBeCloseTo(0.1);
    expect(g.inFlight).toBe(0);
  });

  it("charges the reserved worst case when the actual cost is unknown", () => {
    const g = new CostGuard(1, 0);
    g.tryReserve(0.5)!.settle(null);
    expect(g.spent).toBeCloseTo(0.5);
  });

  it("stays stopped once the cap is hit, even if a smaller call would fit", () => {
    const g = new CostGuard(1, 0);
    expect(g.tryReserve(2)).toBeNull();
    expect(g.capReached).toBe(true);
    expect(g.tryReserve(0.01)).toBeNull();
  });

  it("ignores a second settle of the same reservation", () => {
    const g = new CostGuard(1, 0);
    const r = g.tryReserve(0.5)!;
    r.settle(0.2);
    r.settle(0.2);
    expect(g.spent).toBeCloseTo(0.2);
  });
});
