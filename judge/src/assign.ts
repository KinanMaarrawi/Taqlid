import type { ModelConfig } from "@taqlid/schemas";

/**
 * The judges for a response: the first `n` in pool order whose family differs from the judged
 * model's, so a judge never judges its own family. Deterministic, so resuming picks the same judges.
 */
export function assignJudges(pool: ModelConfig[], modelFamily: string, n: number): ModelConfig[] {
  const eligible = pool.filter((j) => j.family !== modelFamily);
  if (eligible.length < n)
    throw new Error(
      `only ${eligible.length} judge(s) outside family "${modelFamily}", need ${n}: add judges from other families`,
    );
  return eligible.slice(0, n);
}
