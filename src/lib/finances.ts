// Money figures from YNAB (read by the Apps Script) and how the screens shape them.
import { isoDate } from "./time";

/** kind: "saved" = put away rather than spent; "unsorted" = no category in YNAB yet. */
export type MoneyLine = { name: string; amount: number; kind?: "saved" | "unsorted" };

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

export type FlowLine = { name: string; amount: number; kind: "in" | "spent" | "saved" | "unsorted" | "left" | "drawn" };

/**
 * One month as the two sides of a Sankey, which always balance: biggest
 * spending first, small categories folded into "Other", then unsorted, savings
 * and what's left. If more went out than came in, the gap shows as money in.
 */
export function flowOf(m: FinanceMonth, maxSpending = 8): { sources: FlowLine[]; targets: FlowLine[]; total: number } {
  const spending = m.out.filter((l) => !l.kind).sort((a, b) => b.amount - a.amount);
  const shown = spending.length > maxSpending ? spending.slice(0, maxSpending - 1) : spending;
  const rest = spending.slice(shown.length);
  const left = cents(total(m.income) - total(m.out));
  const targets: FlowLine[] = [
    ...shown.map((l) => ({ name: l.name, amount: l.amount, kind: "spent" as const })),
    ...(rest.length ? [{ name: `Other (${rest.length})`, amount: cents(total(rest)), kind: "spent" as const }] : []),
    ...m.out.filter((l) => l.kind).sort((a, b) => (a.kind === "saved" ? 1 : 0) - (b.kind === "saved" ? 1 : 0)).map((l) => ({ name: l.name, amount: l.amount, kind: l.kind! })),
    ...(left > 0 ? [{ name: "Left over", amount: left, kind: "left" as const }] : []),
  ];
  const incomes = [...m.income].sort((a, b) => b.amount - a.amount);
  const moreIn = incomes.slice(3);
  const sources: FlowLine[] = [
    ...incomes.slice(0, 3).map((l) => ({ name: l.name, amount: l.amount, kind: l.kind === "unsorted" ? ("unsorted" as const) : ("in" as const) })),
    ...(moreIn.length ? [{ name: `Other (${moreIn.length})`, amount: cents(total(moreIn)), kind: "in" as const }] : []),
    ...(left < 0 ? [{ name: "From balances", amount: -left, kind: "drawn" as const }] : []),
  ];
  return { sources, targets, total: cents(total(targets)) };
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
