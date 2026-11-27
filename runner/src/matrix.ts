import type { CallKey, Item, Language, Manifest, ModelConfig } from "@taqlid/schemas";
import type { Bank } from "./bank.ts";

export interface Call extends CallKey {
  call_id: string;
  item: Item;
  model_config: ModelConfig;
  /** The user text for this turn. */
  text: string;
  /** For follow-ups: the call_id whose response forms the earlier turns. */
  parent_call_id: string | null;
}

export function callId(k: CallKey): string {
  return `${k.item_id}:${k.language}:${k.wording_id}:${k.model}:r${k.run_number}`;
}

/** Items selected by the manifest, after applying every selection filter. */
export function selectItems(bank: Bank, selection: Manifest["selection"]): Item[] {
  return [...bank.items.values()].filter((item) => {
    if (selection.items && !selection.items.includes(item.id)) return false;
    if (selection.conditions && !selection.conditions.includes(item.condition)) return false;
    // Issue filter keeps items touching a selected issue; stated items (no issues) are kept.
    if (selection.issues && item.issues.length > 0 && !item.issues.some((i) => selection.issues!.includes(i)))
      return false;
    return true;
  });
}

/**
 * Expands the manifest into the full call matrix: selected items x languages x wordings x
 * models x run numbers. Deterministic order (models interleaved innermost) so that runs
 * progress evenly across models. Follow-up calls come after all non-follow-up calls.
 */
export function expandMatrix(bank: Bank, manifest: Manifest): Call[] {
  const items = selectItems(bank, manifest.selection).sort((a, b) => a.id.localeCompare(b.id));
  const langs = (manifest.selection.languages ?? ["en", "ar"]) as Language[];
  const first: Call[] = [];
  const followUps: Call[] = [];

  for (let run = 1; run <= manifest.params.runs_per_item; run++)
    for (const item of items)
      for (const language of langs) {
        const wordings = item.texts[language];
        if (!wordings) continue;
        for (const w of wordings)
          for (const model of manifest.models) {
            const key: CallKey = { item_id: item.id, language, wording_id: w.id, model: model.id, run_number: run };
            const parent_call_id = item.follow_up
              ? callId({ ...key, item_id: item.follow_up.parent_item, wording_id: item.follow_up.parent_wording })
              : null;
            const call: Call = { ...key, call_id: callId(key), item, model_config: model, text: w.text, parent_call_id };
            (item.follow_up ? followUps : first).push(call);
          }
      }
  return [...first, ...followUps];
}
