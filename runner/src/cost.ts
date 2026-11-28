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
    if (this.stopped) return null;
    // Count in-flight calls at their worst case, or concurrent calls could jointly overshoot.
    if (this.spentUsd + this.reserved + amountUsd > this.capUsd) {
      this.stopped = true;
      return null;
    }
    this.reserved += amountUsd;
    let settled = false;
    return {
      amount: amountUsd,
      settle: (actualUsd: number | null) => {
        if (settled) return;
        settled = true;
        this.reserved -= amountUsd;
        // Unknown cost: charge the worst case we reserved, so the cap errs towards stopping early.
        this.spentUsd += actualUsd ?? amountUsd;
        if (this.spentUsd >= this.capUsd) this.stopped = true;
      },
    };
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
