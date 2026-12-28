import type { Meeting } from "./types";

/** Returns a Date on the same calendar day as `day`, at "HH:MM" local time. */
export function atTime(day: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
}

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function sameDay(a: Date, b: Date): boolean {
  return isoDate(a) === isoDate(b);
}

/** Events on a day. All-day events that span several days show on each of them, first. */
export function meetingsOn(meetings: Meeting[], day: Date): Meeting[] {
  const t = +startOfDay(day);
  return meetings
    .filter((m) => (m.allDay ? +startOfDay(new Date(m.start)) <= t && t < +new Date(m.end) : sameDay(new Date(m.start), day)))
    .sort((a, b) => Number(!!b.allDay) - Number(!!a.allDay) || +new Date(a.start) - +new Date(b.start));
}

/** "All day" or the start time. */
export function startLabel(m: Meeting): string {
  return m.allDay ? "All day" : formatClock(new Date(m.start));
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

/** 12-hour clock: "9:05 AM", "3:30 PM". */
export function formatClock(d: Date): string {
  const h = d.getHours() % 12 || 12;
  return `${h}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() < 12 ? "AM" : "PM"}`;
}

export function greeting(now: Date): string {
  const h = now.getHours();
  if (h < 12) return "Good morning.";
  if (h < 18) return "Good afternoon.";
  return "Good evening.";
}

