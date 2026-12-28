// Trips & stays: flights, hotels and trip markers from your calendar, grouped
// into trips (outbound, stay, return) so Today can summarise them.
import type { Meeting } from "./types";

export type LegKind = "flight" | "stay" | "trip";
export type TripLeg = { kind: LegKind; meeting: Meeting };
export type Trip = { id: string; name: string; start: Date; end: Date; legs: TripLeg[] };

const FLIGHT = /\bflight\b|✈|\b[A-Z]{3}\s*(?:→|->|–|—|-|to)\s*[A-Z]{3}\b/i;
const STAY = /\b(hotel|stay at|airbnb|vrbo|inn|resort|lodge|motel)\b/i;
const TRIP = /\b(trip|vacation|getaway)\b/i;

export function legKind(m: Meeting): LegKind | null {
  if (FLIGHT.test(m.title)) return "flight";
  if (STAY.test(m.title)) return "stay";
  if (m.allDay && TRIP.test(m.title)) return "trip";
  return null;
}

/** "DEN → IAH" from a flight title, if it has airport codes. */
export function route(title: string): string | null {
  const r = title.match(/\b([A-Z]{3})\s*(?:→|->|–|—|-|to)\s*([A-Z]{3})\b/);
  return r ? `${r[1]} → ${r[2]}` : null;
}

function destination(legs: TripLeg[]): string {
  const flight = legs.find((l) => l.kind === "flight")?.meeting;
  if (flight) {
    const to = flight.title.match(/\bto\s+([A-Z][\p{L} .'-]+?)(?:\s*[(,·]|$)/u);
    if (to && !/^[A-Z]{3}$/.test(to[1].trim())) return to[1].trim();
    const code = flight.title.match(/\b[A-Z]{3}\s*(?:→|->|–|—|-|to)\s*([A-Z]{3})\b/);
    if (code) return code[1];
  }
  const trip = legs.find((l) => l.kind === "trip")?.meeting;
  if (trip) return trip.title.replace(TRIP, "").replace(/\s+/g, " ").trim() || trip.title;
  const stay = legs.find((l) => l.kind === "stay")?.meeting;
  if (stay?.location) return stay.location.split(",")[0].trim();
  return stay ? stay.title.replace(/^(check[- ]?in|hotel|stay)\s*[:·-]?\s*/i, "") : "Trip";
}

/** Upcoming trips, soonest first. Legs within 36 hours of each other are one trip. */
export function findTrips(meetings: Meeting[], now: Date): Trip[] {
  const legs = meetings
    .map((m) => ({ m, kind: legKind(m) }))
    .filter((x): x is { m: Meeting; kind: LegKind } => !!x.kind && new Date(x.m.end) > now)
    .sort((a, b) => +new Date(a.m.start) - +new Date(b.m.start));
  const trips: Trip[] = [];
  const GAP = 36 * 3_600_000;
  for (const { m, kind } of legs) {
    const s = new Date(m.start);
    const e = new Date(m.end);
    const last = trips[trips.length - 1];
    if (last && +s <= +last.end + GAP) {
      last.legs.push({ kind, meeting: m });
      if (e > last.end) last.end = e;
    } else {
      trips.push({ id: m.id, name: "", start: s, end: e, legs: [{ kind, meeting: m }] });
    }
  }
  trips.forEach((t) => (t.name = destination(t.legs)));
  return trips;
}
