import type { Conflict, Meeting } from "./types";
import { formatClock, isoDate } from "./time";

/**
 * Calendar conflicts for personal use: events that overlap, and events on a day
 * you marked as Away. (No working-hours checks: Daily Desk is personal.)
 */
export function findConflicts(meetings: Meeting[], isAway: (d: Date) => boolean): Conflict[] {
  const out: Conflict[] = [];
  // All-day items (birthdays, trips, "Vacation") never clash with timed events.
  // Same for multi-day stays (a hotel booking overlaps everything on the trip).
  const sorted = meetings.filter((m) => !m.allDay && +new Date(m.end) - +new Date(m.start) < 86_400_000).sort((a, b) => +new Date(a.start) - +new Date(b.start));
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j];
      if (+new Date(b.start) >= +new Date(a.end)) break;
      out.push({
        id: `clash-${a.id}-${b.id}`,
        kind: "clash",
        date: isoDate(new Date(a.start)),
        text: `“${a.title}” (${formatClock(new Date(a.start))}) overlaps “${b.title}” (${formatClock(new Date(b.start))})`,
      });
    }
    if (isAway(new Date(a.start))) {
      out.push({ id: `away-${a.id}`, kind: "away", date: isoDate(new Date(a.start)), text: `“${a.title}” is on a day you're away` });
    }
  }
  return out;
}
