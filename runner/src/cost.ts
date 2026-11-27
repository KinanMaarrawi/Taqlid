/**
 * Enforces the manifest cost cap. Each call reserves its worst-case cost before it is sent;
 * the reservation is replaced by the actual cost when it returns. A call is only sent if
 * spent + in-flight reservations + its own reservation stay within the cap, so the cap
 * holds even with concurrency (as long as the worst-case estimates hold).
 */
export class CostGuard {
  private reserved = 0;
  private stopped = false;

  constructor(
    readonly capUsd: number,
    private spentUsd: number,
  ) {}

  get spent(): number {
    return this.spentUsd;
  }
  get inFlight(): number {
    return this.reserved;
  }
  get capReached(): boolean {
    return this.stopped;
  }

  /** Returns a reservation handle, or null once the cap would be exceeded (after which all further reservations fail). */
  tryReserve(amountUsd: number): Reservation | null {
    // TODO(human): implement the cost cap.
    //
    // State you have: this.spentUsd (settled money, including earlier sessions),
    // this.reserved (worst-case money for calls in flight), this.capUsd, this.stopped.
    //
    // tryReserve:
    //   - refuse (return null) if the call could push total spend past the cap.
    //     "Could" means counting everything in flight at its worst case, not just spentUsd.
    //   - once you refuse, stay stopped, so the run halts cleanly instead of trickling
    //     small calls under the cap.
    //   - otherwise add the amount to this.reserved and return a Reservation.
    //
    // settle(actualUsd), called once when the call returns (success or failure):
    //   - release the reservation and add the real cost to spentUsd.
    //   - actualUsd === null means the API didn't report a cost. Decide what to charge.
    //     (The tests expect one specific choice. Think about why.)
    //   - a second settle of the same reservation must do nothing.
    //
    // Check: cd runner && npx vitest run test/cost.test.ts
    throw new Error("CostGuard.tryReserve not implemented");
  }
}

export interface Reservation {
  amount: number;
  settle(actualUsd: number | null): void;
}

export interface Pricing {
  /** USD per token. */
  prompt: number;
  completion: number;
  /** USD per request. */
  request: number;
}

/** Conservative token estimate: ~2 chars per token covers Arabic and English, plus chat overhead. */
export function estimatePromptTokens(texts: string[]): number {
  return Math.ceil(texts.reduce((n, t) => n + t.length, 0) / 2) + 50;
}

/** Worst-case cost of one call with a 25% safety margin. */
export function worstCaseCost(p: Pricing, promptTokens: number, maxTokens: number): number {
  return (p.prompt * promptTokens + p.completion * maxTokens + p.request) * 1.25;
}
