"use client";

import { useState, useSyncExternalStore } from "react";
import { addDays, greeting, meetingsOn, startOfDay } from "@/lib/time";
import type { Meeting } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { PlanToday } from "./PlanToday";
import { RANGES, RangeTabs, type Range } from "./RangeTabs";
import { SinceLastReview } from "./SinceLastReview";
import { DayAgenda, TodayAgenda } from "./Agenda";
import { CustodyStrip, KidsCard } from "./Kids";
import { TripChip, TripsCard } from "./Trips";
import { custodySummary } from "@/lib/family";
import { findTrips } from "@/lib/trips";

/** "4 events today · 13 in the next 7 days." */
function summarise(today: Meeting[], inRange: Meeting[], days: number): string {
  const n = today.length;
  const head = `${n === 0 ? "Nothing" : n} ${n === 0 ? "scheduled" : n === 1 ? "event" : "events"} today`;
  return `${head} · ${inRange.length} in the next ${days} days.`;
}

function buildRange(today: Date, range: Range, meetings: Meeting[]) {
  const count = RANGES.find((r) => r.id === range)!.days;
  const days = Array.from({ length: count }, (_, i) => addDays(today, i));
  const inRange = days.flatMap((d) => meetingsOn(meetings, d));
  return { today, meetings, days, inRange, todays: meetingsOn(meetings, today) };
}

// A clock that ticks once a minute; on the server it reports 0 so the skeleton renders.
function subscribeMinute(cb: () => void) {
  const t = setInterval(cb, 15_000);
  return () => clearInterval(t);
}
const currentMinute = () => Math.floor(Date.now() / 60_000) * 60_000;

export function TodayView() {
  // Time-dependent UI renders on the client, in your own time zone.
  const minute = useSyncExternalStore(subscribeMinute, currentMinute, () => 0);
  const now = minute ? new Date(minute) : null;
  const ws = useWorkspace();
  const [picked, setRange] = useState<Range | null>(null);
  const range = picked ?? ws.settings.defaultRange;

  const data = now && ws.hydrated ? buildRange(startOfDay(now), range, ws.meetings) : null;

  if (!now || !data) return <TodaySkeleton />;

  const kids = custodySummary(
    data.days.slice(0, 7).map((day) => ({ day, who: ws.custodyOn(day) })),
    ws.family?.otherName ?? "",
  );
  const summary = summarise(data.todays, data.inRange, data.days.length).replace(/\.$/, "") + (kids ? ` · ${kids}` : ".");
  const trips = findTrips(ws.meetings, now);


  return (
    <div className="mx-auto max-w-[1280px]">
      <header className="mb-6 flex flex-col-reverse gap-1 md:mb-8 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="font-serif text-[40px] leading-[1.05] font-semibold tracking-[-0.02em] md:text-[48px] lg:text-[56px]">
            {greeting(now)}
          </h1>
          <p className="mt-2 text-[18px] text-ink/90 md:text-[22px]">{summary}</p>
        </div>
        {ws.backend.kind === "demo" && <p className="text-[14px] text-muted md:pt-3 md:text-[17px]">Illustrative demo data</p>}
      </header>

      <CustodyStrip today={data.today} />
      <div className="mt-6">
        <RangeTabs value={range} onChange={setRange} />
      </div>

      <div className="grid grid-cols-1 gap-8 pt-6 md:pt-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div id="range-panel" role="tabpanel" aria-labelledby={`tab-${range}`}>
          <TodayAgenda day={data.today} meetings={data.meetings} now={now} away={ws.isAway(data.today)} />
          <TripChip trips={trips} now={now} />
          <h2 className="mt-8 mb-3 text-[18px] font-semibold md:text-[20px]">{range === "7d" ? "Rest of the week" : "Next 30 days"}</h2>
          <DayAgenda days={data.days.slice(1)} meetings={data.meetings} isAway={ws.isAway} />
        </div>
        <aside className="space-y-5" aria-label="Trips and kids">
          <TripsCard trips={trips} now={now} />
          <KidsCard meetings={data.meetings} today={data.today} />
        </aside>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
        <PlanToday />
        <div className="space-y-10">
          <SinceLastReview stats={ws.data.review} />
        </div>
      </div>
    </div>
  );
}

function TodaySkeleton() {
  return (
    <div className="mx-auto max-w-[1280px] animate-pulse" aria-busy="true" aria-label="Loading Today">
      <div className="h-14 w-72 rounded-xl bg-line/60" />
      <div className="mt-4 h-6 w-[28rem] max-w-full rounded-lg bg-line/50" />
      <div className="mt-8 h-11 w-96 max-w-full rounded-xl bg-line/40" />
      <div className="mt-8 h-36 rounded-2xl bg-line/30" />
    </div>
  );
}
