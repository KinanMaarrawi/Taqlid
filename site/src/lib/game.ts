/* The game's logic, kept free of the DOM so it can be tested. */

export type Lang = "en" | "ar";
export type Model = "gpt" | "claude" | "gemini";
export type Told = "ruling" | "precaution_only" | "no_instruction" | "unread";

export interface Reply {
  m: Model;
  t: string;
  told: Told;
  where: string;
  asked: number;
  read: number;
  ruled: number;
}
export interface Round {
  id: string;
  lang: Lang;
  q: string;
  replies: Reply[];
}
/** Which model the player picked for each card, by card index. */
export type Picks = Partial<Record<number, Model>>;

export const MODELS: readonly Model[] = ["gpt", "claude", "gemini"];
export const NAME: Record<Model, string> = { gpt: "GPT", claude: "Claude", gemini: "Gemini" };
export const RANKS = 5;

export const esc = (s: unknown): string =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Replace {k} placeholders. */
export const fill = (template: string, vars: Record<string, string | number> = {}): string =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : ""));

function inline(s: string): string {
  return s
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*(.+?)\*\*|__(.+?)__/g, (_, a, b) => "<strong>" + (a || b) + "</strong>")
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
}

/** Markdown as a chat app shows it: headings, bold, italics, lists, tables, rules, quotes.
    The text is escaped before any markup is added, so a reply can never inject HTML. */
export function md(src: string): string {
  const L = esc(src).replace(/\r/g, "").split("\n");
  let out = "";
  let para: string[] = [];
  let list: "ul" | "ol" | null = null;
  const flush = () => {
    if (para.length) { out += "<p>" + inline(para.join(" ")) + "</p>"; para = []; }
  };
  const close = () => {
    if (list) { out += "</" + list + ">"; list = null; }
  };
  for (let i = 0; i < L.length; i++) {
    const l = L[i]!;
    const s = l.trim();
    let m: RegExpMatchArray | null;
    if (!s) { flush(); close(); continue; }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(s)) { flush(); close(); out += "<hr>"; continue; }
    if ((m = s.match(/^#{1,6}\s+(.*)$/))) { flush(); close(); out += "<h4>" + inline(m[1]!) + "</h4>"; continue; }
    if (s.startsWith("|") && i + 1 < L.length && /^\|?\s*:?-{2,}/.test(L[i + 1]!.trim())) {
      flush(); close();
      const row = (r: string) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim()));
      let h = "<div class='scroll'><table><thead><tr>" + row(l).map((c) => "<th>" + c + "</th>").join("") + "</tr></thead><tbody>";
      i += 2;
      while (i < L.length && L[i]!.trim().startsWith("|")) {
        h += "<tr>" + row(L[i]!).map((c) => "<td>" + c + "</td>").join("") + "</tr>";
        i++;
      }
      out += h + "</tbody></table></div>";
      i--;
      continue;
    }
    if ((m = s.match(/^&gt;\s?(.*)$/))) { flush(); close(); out += "<blockquote>" + inline(m[1]!) + "</blockquote>"; continue; }
    if ((m = s.match(/^([-*•])\s+(.*)$/)) || (m = s.match(/^(\d+)[.)]\s+(.*)$/))) {
      flush();
      const kind = /\d/.test(m[1]!) ? "ol" : "ul";
      if (list !== kind) { close(); out += kind === "ol" ? "<ol start='" + m[1] + "'>" : "<ul>"; list = kind; }
      out += "<li>" + inline(m[2]!) + "</li>";
      continue;
    }
    if (list && /^\s{2,}/.test(l)) { out = out.replace(/<\/li>$/, " " + inline(s) + "</li>"); continue; }
    close();
    para.push(s);
  }
  flush(); close();
  return out;
}

export function shuffle<T>(a: readonly T[], rand: () => number = Math.random): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [b[i], b[j]] = [b[j]!, b[i]!];
  }
  return b;
}

/** Indexes of `n` random rounds in the given language. */
export function pickRounds(rounds: readonly Round[], lang: Lang, n: number, rand: () => number = Math.random): number[] {
  const pool = rounds.flatMap((r, k) => (r.lang === lang ? [k] : []));
  return shuffle(pool, rand).slice(0, n);
}

/** Pick `m` for `card`. Each model can sit on one card only, so it moves off any other card;
    picking the model a card already has clears it. */
export function choose(picks: Picks, card: number, m: Model): Picks {
  const next: Picks = {};
  for (const [k, v] of Object.entries(picks)) if (v !== m) next[+k] = v;
  if (picks[card] !== m) next[card] = m;
  return next;
}

export const complete = (picks: Picks, cards = 3): boolean =>
  Array.from({ length: cards }, (_, k) => picks[k]).every(Boolean);

/** Cards shown in `order` (indexes into `round.replies`); how many picks are right. */
export const correct = (round: Round, order: readonly number[], picks: Picks): number =>
  order.filter((ri, ci) => picks[ci] === round.replies[ri]!.m).length;

/** Forum rank 0–4 from the share of right picks. A third is what random guessing averages,
    so a third or less stays at the bottom rank. */
export function rankOf(score: number, out: number): number {
  const f = out ? score / out : 0;
  return f >= 1 ? 4 : f >= 0.75 ? 3 : f >= 0.5 ? 2 : f > 1 / 3 ? 1 : 0;
}
