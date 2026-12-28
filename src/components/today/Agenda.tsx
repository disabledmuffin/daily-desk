import { CalendarDays } from "lucide-react";
import { formatClock, meetingsOn, startLabel } from "@/lib/time";
import type { Meeting } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { CustodyTag, KidDot } from "./Kids";

const dayName = (d: Date, long = false) =>
  d.toLocaleDateString(undefined, long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric", month: "short" });

/** Today's events as a list, with past events faded and the next one marked. */
export function TodayAgenda({ day, meetings, now, away }: { day: Date; meetings: Meeting[]; now: Date; away: boolean }) {
  const { kidOf } = useWorkspace();
  const list = meetingsOn(meetings, day);
  const nextId = list.find((m) => !m.allDay && new Date(m.end) > now)?.id;
  return (
    <section aria-labelledby="today-h" className="rounded-2xl border border-line bg-surface p-4 md:p-6">
      <h2 id="today-h" className="mb-3 flex flex-wrap items-baseline gap-x-2 font-serif text-[24px] font-semibold md:text-[28px]">
        Today <span className="font-sans text-[15px] font-normal text-muted">{dayName(day, true)}</span>
      </h2>
      {away ? (
        <p className="rounded-xl bg-away px-4 py-3 text-away-ink">Away</p>
      ) : list.length === 0 ? (
        <p className="py-3 text-muted">Nothing scheduled today.</p>
      ) : (
        <ul>
          {list.map((m) => {
            const s = new Date(m.start);
            const e = new Date(m.end);
            const past = !m.allDay && e <= now;
            const live = s <= now && now < e;
            const next = m.id === nextId;
            const kid = kidOf(m);
            return (
              <li
                key={m.id}
                className={`flex min-h-[60px] items-center gap-4 border-line py-3 not-last:border-b ${past ? "opacity-55" : ""}`}
                style={kid ? { background: `linear-gradient(90deg, ${kid.color}14, transparent 60%)` } : undefined}
              >
                <span className="w-[92px] shrink-0 text-[15px] leading-tight text-muted tabular-nums md:w-[170px] md:text-[16px]">
                  {m.allDay ? "All day" : `${formatClock(s)} – ${formatClock(e)}`}
                </span>
                {kid ? (
                  <KidDot kid={kid} />
                ) : (
                  <span className={`h-9 w-1 shrink-0 rounded-full ${next ? "bg-primary" : "bg-chart"}`} aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1 truncate text-[17px] font-semibold md:text-[18px]">{kid ? `${kid.name} · ${kid.title}` : m.title}</span>
                {next && (
                  <span className="shrink-0 rounded-full bg-primary-soft px-3 py-1 text-[13px] font-semibold text-primary">
                    {live ? "Now" : "Next"}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The days after today, one card each. */
export function DayAgenda({ days, meetings, isAway }: { days: Date[]; meetings: Meeting[]; isAway: (d: Date) => boolean }) {
  const { kidOf } = useWorkspace();
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {days.map((d) => {
        const list = meetingsOn(meetings, d);
        const away = isAway(d);
        return (
          <li
            key={+d}
            className={`rounded-2xl border p-4 ${away ? "border-away bg-away text-away-ink" : "border-line bg-surface"}`}
          >
            <h3 className="mb-2 flex items-center justify-between gap-2 text-[16px] font-semibold">
              {dayName(d)}
              <CustodyTag day={d} />
            </h3>
            {away && <p className="mb-1 text-[15px]">Away</p>}
            {list.length === 0 ? (
              away ? null : 
              <p className="text-[15px] text-muted">Nothing scheduled</p>
            ) : (
              <ul className="space-y-1.5">
                {list.map((m) => {
                  const kid = kidOf(m);
                  return (
                    <li key={m.id} className="flex items-center gap-3 text-[15px]">
                      {kid ? <KidDot kid={kid} size={18} /> : <CalendarDays size={16} strokeWidth={1.6} className="shrink-0 text-primary" aria-hidden="true" />}
                      <span className="w-[70px] shrink-0 whitespace-nowrap text-muted tabular-nums">{startLabel(m)}</span>
                      <span className={`min-w-0 truncate ${kid ? "font-semibold" : ""}`}>{kid ? `${kid.name} · ${kid.title}` : m.title}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
