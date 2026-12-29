// Money figures from YNAB (read by the Apps Script) and how the screens shape them.
import { isoDate } from "./time";

/** kind: "saved" = put away rather than spent; "unsorted" = no category in YNAB yet. */
export type MoneyLine = {
  name: string;
  amount: number;
  kind?: "saved" | "unsorted";
  group?: string; // its YNAB group, such as Bills
  sub?: string; // your own choice from the Sheet's "Money groups" tab
};

export type FinanceMonth = {
  month: string; // YYYY-MM
  net: number; // net assets at the end of the month (or now)
  income: MoneyLine[];
  out: MoneyLine[];
  toSort: number; // transactions with no category
};

export type FinanceData = {
  status: "ok";
  asOf: string; // ISO
  net: number; // bank + cards + investments
  bank: number;
  cards: number; // negative when you owe
  investments: number;
  months: FinanceMonth[]; // oldest first
  upcoming: { date: string; name: string; amount: number }[];
  investmentsUpdated: string | null; // YYYY-MM-DD
  error?: string; // the last sync failed; these figures are older
};

/** off = no YNAB token in the script yet. */
export type Finances = { status: "off" } | { status: "error"; error: string } | FinanceData;

export const usd = (n: number) => `${n < 0 ? "−" : ""}$${Math.round(Math.abs(n)).toLocaleString("en-US")}`;
export const signed = (n: number) => (n > 0 ? "+" : "") + usd(n);
/** 4300 → "4.3K" with a sign, for tight labels. */
export function compactSigned(n: number): string {
  const a = Math.abs(n);
  const s = a >= 999_500 ? `${(a / 1e6).toFixed(1)}M` : a >= 99_500 ? `${Math.round(a / 1000)}K` : a >= 1000 ? `${(a / 1000).toFixed(1)}K` : String(Math.round(a));
  return `${n < 0 ? "−" : n > 0 ? "+" : ""}${s}`;
}

export function monthName(month: string, style: "short" | "long" = "short"): string {
  return new Date(`${month}-15T12:00:00`).toLocaleDateString("en-US", style === "short" ? { month: "short" } : { month: "long", year: "numeric" });
}

/** Change in net assets each month. The first month has nothing before it, so it is null. */
export const changes = (months: FinanceMonth[]): (number | null)[] => months.map((m, i) => (i ? m.net - months[i - 1].net : null));

const total = (lines: { amount: number }[]) => lines.reduce((s, l) => s + l.amount, 0);
const cents = (n: number) => Math.round(n * 100) / 100;

// Everyday words that place a category under a subcategory. The first match wins.
const SUBS: [string, RegExp][] = [
  ["Family support", /\b(alimony|(spousal|child) support)\b/i],
  ["Insurance", /\binsurance\b/i],
  ["Pets", /\b(pets?|dogs?|cats?|vet)\b/i],
  ["Kids", /\b(kids?|child(ren)?|childcare|daycare|preschool|school|babysit\w*|baby|sitter|camp)\b/i],
  ["Subscriptions", /\b(streaming|subscriptions?|memberships?|gym|software|apps?)\b/i],
  ["Utilities", /\b(utilit\w+|electric\w*|water|sewer|trash|internet|wi-?fi|phone|mobile|cable)\b/i],
  ["Housing", /\b(rent|mortgage|hoa|property tax(es)?|home|house|household|furniture|yard)\b/i],
  ["Transport", /\b(car|auto|gas|fuel|parking|tolls?|transport\w*|transit|uber|lyft)\b/i],
  ["Health", /\b(health|medical|doctor|dentist|dental|pharmacy|therapy|vision)\b/i],
  ["Eating out", /\b(dining|restaurants?|eating out|takeout|coffee|bars?)\b/i],
  ["Groceries", /\b(grocer\w+|food|supplies)\b/i],
  ["Travel", /\b(vacations?|travel|trips?|flights?|hotels?)\b/i],
  ["Shopping", /\b(cloth\w+|shopping|shoes|gifts?|electronics)\b/i],
  ["Fun", /\b(fun|games?|gaming|entertainment|hobb\w+|movies|music|sports?|books?)\b/i],
  ["Fees & interest", /\b(fees?|interest|debt)\b/i],
  ["Unplanned", /\b(forgot|unplanned|unexpected|emergenc\w+|misc\w*)\b/i],
];

/** Where a category sits inside its group. One that matches nothing keeps its own name, so it still shows. */
export const subOf = (l: MoneyLine): string => l.sub ?? SUBS.find(([, words]) => words.test(l.name))?.[0] ?? l.name;

export type FlowLine = { name: string; amount: number; kind: "in" | "spent" | "saved" | "unsorted" | "left" | "drawn" };
export type FlowSub = { name: string; amount: number; lines: MoneyLine[] };
export type FlowGroup = { name: string; amount: number; subs: FlowSub[] };

const UNGROUPED = "Other spending";
const ORDER = ["Bills", "Needs", "Wants"];

/** A month's spending as YNAB groups, then subcategories. Any other YNAB group follows Bills, Needs and Wants by itself. */
export function groupsOf(m: FinanceMonth): FlowGroup[] {
  const groups = new Map<string, Map<string, MoneyLine[]>>();
  for (const l of m.out.filter((l) => !l.kind)) {
    const name = l.group || UNGROUPED;
    const subs = groups.get(name) ?? new Map<string, MoneyLine[]>();
    groups.set(name, subs.set(subOf(l), [...(subs.get(subOf(l)) ?? []), l]));
  }
  const rank = (g: FlowGroup) => (g.name === UNGROUPED ? 99 : (ORDER.indexOf(g.name) + 1 || 50));
  return [...groups]
    .map(([name, subs]) => {
      const list = [...subs].map(([sub, lines]) => ({ name: sub, amount: cents(total(lines)), lines })).sort((a, b) => b.amount - a.amount);
      return { name, amount: cents(total(list)), subs: list };
    })
    .sort((a, b) => rank(a) - rank(b) || b.amount - a.amount);
}

/** Keeps the biggest subcategories and folds the rest into one, so the chart stays readable. */
function fold(g: FlowGroup, max: number): FlowGroup {
  if (g.subs.length <= max) return g;
  const rest = g.subs.slice(max - 1);
  return { ...g, subs: [...g.subs.slice(0, max - 1), { name: `Smaller (${rest.length})`, amount: cents(total(rest)), lines: rest.flatMap((s) => s.lines) }] };
}

/**
 * One month as a Sankey, which always balances: money in, then groups and
 * their subcategories, then what isn't spending (no category yet, savings,
 * left over). If more went out than came in, the gap shows as money in.
 */
export function flowOf(m: FinanceMonth, maxSubs = 5): { sources: FlowLine[]; groups: FlowGroup[]; rest: FlowLine[]; total: number } {
  const groups = groupsOf(m).map((g) => fold(g, maxSubs));
  const left = cents(total(m.income) - total(m.out));
  const sum = (kind: "unsorted" | "saved") => cents(total(m.out.filter((l) => l.kind === kind)));
  const rest: FlowLine[] = [
    { name: "No category", amount: sum("unsorted"), kind: "unsorted" as const },
    { name: "Savings", amount: sum("saved"), kind: "saved" as const },
    { name: "Left over", amount: left, kind: "left" as const },
  ].filter((l) => l.amount > 0);
  const incomes = [...m.income].sort((a, b) => b.amount - a.amount);
  const moreIn = incomes.slice(3);
  const sources: FlowLine[] = [
    ...incomes.slice(0, 3).map((l) => ({ name: l.name, amount: l.amount, kind: l.kind === "unsorted" ? ("unsorted" as const) : ("in" as const) })),
    ...(moreIn.length ? [{ name: `Other (${moreIn.length})`, amount: cents(total(moreIn)), kind: "in" as const }] : []),
    ...(left < 0 ? [{ name: "From balances", amount: -left, kind: "drawn" as const }] : []),
  ];
  return { sources, groups, rest, total: cents(total(groups) + total(rest)) };
}

/** This month's biggest categories beside the average of up to three finished months before it. */
export function againstUsual(months: FinanceMonth[], count = 6): { name: string; amount: number; usual: number | null }[] {
  const now = months.at(-1);
  if (!now) return [];
  const before = months.slice(-4, -1);
  const spent = (m: FinanceMonth, name: string) => m.out.find((l) => l.name === name && !l.kind)?.amount ?? 0;
  const names = new Set([now, ...before].flatMap((m) => m.out.filter((l) => !l.kind).map((l) => l.name)));
  return [...names]
    .map((name) => ({ name, amount: spent(now, name), usual: before.length ? before.reduce((s, m) => s + spent(m, name), 0) / before.length : null }))
    .sort((a, b) => Math.max(b.amount, b.usual ?? 0) - Math.max(a.amount, a.usual ?? 0))
    .slice(0, count);
}

/** Investment balances only change in YNAB when you update them, so ask once a month. */
export function investmentsDue(f: FinanceData, now: Date): boolean {
  return f.investments !== 0 && (f.investmentsUpdated ?? "").slice(0, 7) < isoDate(now).slice(0, 7);
}

/** Total of the bills (not paychecks) coming up. */
export const billsTotal = (f: FinanceData) => -f.upcoming.filter((u) => u.amount < 0).reduce((s, u) => s + u.amount, 0);

/** Round axis steps that cover [min, max] and always include zero. */
export function axisTicks(min: number, max: number): number[] {
  const lo = Math.min(0, min);
  const hi = Math.max(0, max);
  const raw = (hi - lo || 1) / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((s) => s >= raw)!;
  const out: number[] = [];
  for (let t = Math.floor(lo / step); t <= Math.ceil(hi / step); t++) out.push(t * step);
  return out;
}
