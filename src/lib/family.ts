// Kids: custody days ("My Kids" / "Jordan Kids" style all-day events) and
// events for a particular child ("Ava Dentist"). The names come from your
// private settings on this device; nothing about your family is in the code.
import { startOfDay } from "./time";
import type { Family, Meeting } from "./types";

export const KID_COLORS = ["#b4547c", "#3f6fb0", "#c27c1e", "#4f8a5b", "#7a5bb0", "#b05b3f"];

export type Custody = "you" | "other";

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "you" / "other" when this event is a custody marker, else null. */
export function custodyOf(m: Meeting, f: Family | undefined): Custody | null {
  if (!f) return null;
  const t = norm(m.title);
  if (f.withYou.trim() && t === norm(f.withYou)) return "you";
  if (f.withOther.trim() && t === norm(f.withOther)) return "other";
  return null;
}

/** Who has the kids on a day, from custody events covering it. */
export function custodyOn(markers: Meeting[], day: Date, f: Family | undefined): Custody | null {
  const t = +startOfDay(day);
  for (const m of markers) {
    const c = custodyOf(m, f);
    if (!c) continue;
    const s = +startOfDay(new Date(m.start));
    const e = m.allDay ? +new Date(m.end) : +new Date(m.end) + 1;
    if (s <= t && t < e) return c;
  }
  return null;
}

export type KidMatch = { name: string; color: string; title: string };

/** The child an event is about ("Ava Dentist" → Ava, "Dentist"), or null. */
export function kidOf(m: Meeting, f: Family | undefined): KidMatch | null {
  if (!f) return null;
  for (let i = 0; i < f.kids.length; i++) {
    const name = f.kids[i].trim();
    if (!name) continue;
    const re = new RegExp(`(^|[^\\p{L}])${escape(name)}('s)?(?=$|[^\\p{L}])`, "iu");
    if (re.test(m.title)) {
      const rest = m.title.replace(re, "$1").replace(/^[\s:·–—-]+|[\s:·–—-]+$/g, "").trim();
      const title = rest ? rest[0].toUpperCase() + rest.slice(1) : m.title;
      return { name, color: KID_COLORS[i % KID_COLORS.length], title };
    }
  }
  return null;
}

/** "Kids are with you through Wed, with Jordan from Thu." for the next week. */
export function custodySummary(days: { day: Date; who: Custody | null }[], otherName: string): string | null {
  const known = days.filter((d) => d.who);
  if (!known.length) return null;
  const say = (c: Custody) => (c === "you" ? "with you" : `with ${otherName || "their other parent"}`);
  const wd = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short" });
  const first = days[0].who;
  if (!first) return null;
  const change = days.findIndex((d) => d.who && d.who !== first);
  if (change < 0) return `Kids are ${say(first)} all week.`;
  return `Kids are ${say(first)} through ${wd(days[change - 1].day)}, ${say(days[change].who!)} from ${wd(days[change].day)}.`;
}
