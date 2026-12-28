// Demo natural-language parser for to-dos ("Call mom Sunday", "renew passport by March 3").
// Phase 6 replaces this with Claude; the confirm-before-saving flow stays the same.
import { addDays, isoDate, startOfDay } from "./time";

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

const GROUP_WORDS: Record<string, string[]> = {
  Home: ["house", "home", "furnace", "garden", "clean", "fix", "repair", "gutter", "lawn"],
  Money: ["pay", "bill", "budget", "tax", "bank", "invoice", "refund", "insurance"],
  Family: ["mom", "dad", "grandpa", "grandma", "sister", "brother", "family", "kids"],
  Health: ["doctor", "dentist", "prescription", "gym", "physical", "pharmacy"],
  Errands: ["buy", "return", "pick up", "drop off", "renew", "post office", "groceries"],
};

export type ParsedTodo = { title: string; group: string; due?: string };

export function parseTodo(input: string, now = new Date(), groups: readonly string[] = Object.keys(GROUP_WORDS)): ParsedTodo | null {
  let text = input.trim().replace(/^(remind me to|add|i need to|todo:?)\s+/i, "");
  if (!text) return null;
  const today = startOfDay(now);
  let due: string | undefined;

  const take = (re: RegExp, fn: (m: RegExpMatchArray) => Date | undefined) => {
    const m = text.match(re);
    if (!m) return;
    const d = fn(m);
    if (d) {
      due = isoDate(d);
      text = text.replace(m[0], " ");
    }
  };

  // explicit group: "… in Money" / "… to Family"
  let group: string | undefined;
  const gm = text.match(new RegExp(`\\s+(?:in|to|under)\\s+(${[...groups].sort((x, y) => y.length - x.length).map((g) => g.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "i"));
  if (gm) {
    group = groups.find((g) => g.toLowerCase() === gm[1].toLowerCase());
    text = text.replace(gm[0], " ");
  }

  take(/\b(?:by|on|due)?\s*today\b/i, () => today);
  take(/\b(?:by|on|due)?\s*tomorrow\b/i, () => addDays(today, 1));
  take(/\b(?:by|on|due)?\s*next week\b/i, () => addDays(today, 7));
  take(new RegExp(`\\b(?:by|on|due|this|next)?\\s*(${WEEKDAYS.join("|")})\\b`, "i"), (m) => {
    const target = WEEKDAYS.indexOf(m[1].toLowerCase());
    const diff = (target - today.getDay() + 7) % 7 || 7;
    return addDays(today, diff);
  });
  take(new RegExp(`\\b(?:by|on|due)?\\s*(${MONTHS.join("|")})(?:\\s+(\\d{1,2}))?\\b`, "i"), (m) => {
    const month = MONTHS.indexOf(m[1].toLowerCase());
    const d = new Date(today.getFullYear(), month, m[2] ? Number(m[2]) : 1);
    if (d < today) d.setFullYear(d.getFullYear() + 1);
    return d;
  });

  const title = text.replace(/\s+/g, " ").replace(/\s+(by|on|due)$/i, "").trim();
  if (!title) return null;
  if (!group) {
    const lower = title.toLowerCase();
    group = Object.entries(GROUP_WORDS).find(([g, words]) => groups.includes(g) && words.some((w) => lower.includes(w)))?.[0] ?? groups[0];
  }
  return { title: title[0].toUpperCase() + title.slice(1), group, due };
}
