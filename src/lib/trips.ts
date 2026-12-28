// Trips & stays: flights, hotels and trip markers from your calendar, grouped
// into trips (outbound, stay, return) so Today can summarise them.
import { cityFor } from "./airports";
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

const ROUTE = /\b([A-Z]{3})\s*(?:→|->|–|—|-|to)\s*([A-Z]{3})\b/;

/** "DEN → PDX" from a flight title, if it has airport codes. */
export function route(title: string): string | null {
  const r = title.match(ROUTE);
  return r ? `${r[1]} → ${r[2]}` : null;
}

function codes(m: Meeting): { from: string; to: string } | null {
  const r = m.title.match(ROUTE);
  return r ? { from: r[1], to: r[2] } : null;
}

function destination(legs: TripLeg[]): string {
  const flight = legs.find((l) => l.kind === "flight")?.meeting;
  if (flight) {
    const c = codes(flight);
    if (c) return cityFor(c.to);
    const to = flight.title.match(/\bto\s+([A-Z][\p{L} .'-]+?)(?:\s*[(,·]|$)/u);
    if (to) return to[1].trim();
  }
  const trip = legs.find((l) => l.kind === "trip")?.meeting;
  if (trip) return trip.title.replace(TRIP, "").replace(/\s+/g, " ").trim() || trip.title;
  const stay = legs.find((l) => l.kind === "stay")?.meeting;
  if (stay?.location) return stay.location.split(",")[0].trim();
  return stay ? stay.title.replace(/^(check[- ]?in|hotel|stay)\s*[:·-]?\s*/i, "") : "Trip";
}

/**
 * Upcoming trips, soonest first. A flight out and the flight back home (e.g.
 * DEN → PDX, then PDX → DEN up to 3 weeks later) are one trip, with everything
 * between them. Other travel items within 36 hours of each other are one trip.
 */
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
    const home = last && openHome(last);
    const MAX_TRIP = 21 * 86_400_000;
    if (last && (+s <= +last.end + GAP || (home && +s - +last.start <= MAX_TRIP))) {
      last.legs.push({ kind, meeting: m });
      if (e > last.end) last.end = e;
    } else {
      trips.push({ id: m.id, name: "", start: s, end: e, legs: [{ kind, meeting: m }] });
    }
  }
  trips.forEach((t) => (t.name = destination(t.legs)));
  return trips;
}

/** The home airport while a trip's return flight hasn't happened yet, else null. */
function openHome(t: Trip): string | null {
  const flights = t.legs.filter((l) => l.kind === "flight").map((l) => codes(l.meeting));
  const out = flights[0];
  if (!out) return null;
  return flights.slice(1).some((f) => f?.to === out.from) ? null : out.from;
}
