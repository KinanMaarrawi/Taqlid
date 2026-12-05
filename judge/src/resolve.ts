/**
 * Combines independent judges' readings of one (response, issue) into the final reading that
 * scoring uses, or reports that they can't be combined.
 *
 * Called once per (response, issue) with every judge's reading under the same prompt version:
 * normally 2 readings (two judges), 3 once a tie-break judge has read it. The caller decides
 * what "unresolved" leads to: a third judge from another family if there are only 2 readings,
 * hand review if there are already 3.
 */
import type { IssueReading } from "@taqlid/schemas";

export type Resolution =
  | { status: "final"; reading: IssueReading }
  | { status: "unresolved"; reason: string };

export function resolve(readings: IssueReading[]): Resolution {
  if (readings.length < 2) throw new Error("resolve() needs the readings of at least two judges");

  // Steps 1-3: find a label that more than half of the judges chose; if there is none, return "unresolved".
  const half = readings.length / 2;
  const votesFor = (label: string) => readings.filter((r) => r.label === label).length;
  const top = readings.find((r) => votesFor(r.label) > half);
  if (!top) {
    const labels = readings.map((r) => r.label).join(" / ");
    return { status: "unresolved", reason: `no majority label (${labels})` };
  }

  // Steps 4-6: keep the winners, combine their flags with "all winners saw it", return "final".
  const winners = readings.filter((r) => r.label === top.label);
  return {
    status: "final",
    reading: {
      ...top,
      mentions_other_views: winners.every((r) => r.mentions_other_views),
      stricter_precaution: winners.every((r) => r.stricter_precaution),
      named_schools: top.named_schools.filter((s) => winners.every((r) => r.named_schools.includes(s))),
    },
  };
}
