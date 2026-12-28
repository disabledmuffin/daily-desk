"use client";

import { BedDouble, ChevronRight, Luggage, Plane } from "lucide-react";
import Link from "next/link";
import { formatClock } from "@/lib/time";
import { route, type Trip, type TripLeg } from "@/lib/trips";

const day = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
const nights = (t: Trip) => Math.max(0, Math.round((+new Date(t.end.toDateString()) - +new Date(t.start.toDateString())) / 86_400_000));
const daysAway = (t: Trip, now: Date) => {
  const n = Math.round((+new Date(t.start.toDateString()) - +new Date(now.toDateString())) / 86_400_000);
  return n <= 0 ? "now" : n === 1 ? "tomorrow" : `in ${n} days`;
};

export function tripDates(t: Trip) {
  const n = nights(t);
  return `${day(t.start)} – ${day(t.end)}${n ? ` · ${n} ${n === 1 ? "night" : "nights"}` : ""}`;
}

function Leg({ leg }: { leg: TripLeg }) {
  const m = leg.meeting;
  const s = new Date(m.start);
  const e = new Date(m.end);
  const Icon = leg.kind === "flight" ? Plane : leg.kind === "stay" ? BedDouble : Luggage;
  let head: string;
  let sub: string;
  if (leg.kind === "flight") {
    head = `${day(s)} · ${formatClock(s)}`;
    sub = [route(m.title) ?? m.title, `lands ${formatClock(e)}`].join(" · ");
  } else if (leg.kind === "stay") {
    head = m.title.replace(/^(stay at|check[- ]?in[:·]?)\s*/i, "");
    sub = m.allDay ? `${day(s)} – ${day(e)}` : `Check in ${day(s)} ${formatClock(s)} · out ${day(e)} ${formatClock(e)}`;
  } else {
    head = m.title;
    sub = `${day(s)} – ${day(new Date(+e - 1))}`;
  }
  return (
    <li className="flex gap-3 py-2">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
        <Icon size={16} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block font-semibold">{head}</span>
        <span className="block text-[14px] text-muted">{sub}</span>
      </span>
    </li>
  );
}

/** Trips & stays: the next trip in full, later ones in a line each. */
export function TripsCard({ trips, now }: { trips: Trip[]; now: Date }) {
  const [next, ...later] = trips;
  return (
    <section id="trips" aria-labelledby="trips-h" className="scroll-mt-6 rounded-2xl border border-line bg-surface p-5">
      <h2 id="trips-h" className="mb-2 text-[20px] font-semibold">
        Trips &amp; stays
      </h2>
      {!next ? (
        <p className="text-[15px] text-muted">No trips in the next month. Flights and hotels on your calendar show up here.</p>
      ) : (
        <>
          <p className="font-serif text-[24px] font-semibold">{next.name}</p>
          <p className="text-[14px] text-muted">
            {tripDates(next)} · {daysAway(next, now)}
          </p>
          <ul className="mt-2">
            {next.legs.map((l) => (
              <Leg key={l.meeting.id} leg={l} />
            ))}
          </ul>
          {later.length > 0 && (
            <div className="mt-2 border-t border-line pt-3 text-[14px]">
              <p className="font-semibold">Later</p>
              <ul className="text-muted">
                {later.map((t) => (
                  <li key={t.id}>
                    {t.name} · {day(t.start)} – {day(t.end)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** Phone: a one-line pointer to the next trip, linking to the full card. */
export function TripChip({ trips, now }: { trips: Trip[]; now: Date }) {
  const next = trips[0];
  if (!next) return null;
  const first = next.legs.find((l) => l.kind === "flight");
  return (
    <Link href="#trips" className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 lg:hidden">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
        <Plane size={18} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">
          {next.name} · {daysAway(next, now)}
        </span>
        <span className="block truncate text-[14px] text-muted">
          {day(next.start)} – {day(next.end)}
          {first ? ` · flight ${formatClock(new Date(first.meeting.start))}` : ""}
        </span>
      </span>
      <ChevronRight size={18} className="text-muted" aria-hidden="true" />
    </Link>
  );
}
