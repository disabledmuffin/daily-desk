"use client";

import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { addDays, isoDate, meetingsOn, startLabel, startOfDay } from "@/lib/time";
import type { Meeting } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { Button, Card, PageHeader, Segmented, shortDate } from "@/components/ui/kit";

type View = "week" | "month";

export function CalendarView() {
  const ws = useWorkspace();
  const [view, setView] = useState<View>("week");
  const [offset, setOffset] = useState(0); // weeks or months from now
  if (!ws.hydrated) return null;

  const today = startOfDay(new Date());
  const isAway = ws.isAway;

  let days: Date[];
  let title: string;
  if (view === "week") {
    const start = addDays(today, offset * 7 - today.getDay()); // weeks run Sunday to Saturday
    days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    title = `${shortDate(isoDate(days[0]))} – ${shortDate(isoDate(days[6]))}`;
  } else {
    const first = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    const lead = first.getDay(); // weeks start on Sunday
    const gridStart = addDays(first, -lead);
    const weeks = Math.ceil((lead + new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()) / 7);
    days = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
    title = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }

  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader
        title="Calendar"
        right={
          <Segmented<View>
            label="View"
            value={view}
            onChange={(v) => {
              setView(v);
              setOffset(0);
            }}
            options={[
              { id: "week", label: "Week" },
              { id: "month", label: "Month" },
            ]}
          />
        }
      />

      {ws.conflicts.length > 0 && (
        <Card className="mb-6 border-away p-4 md:p-5">
          <h2 className="flex items-center gap-2 text-[17px] font-semibold">
            <AlertTriangle size={18} className="text-away-ink" aria-hidden="true" />
            {ws.conflicts.length} {ws.conflicts.length === 1 ? "thing to look at" : "things to look at"}
          </h2>
          <ul className="mt-2 space-y-1.5">
            {ws.conflicts.map((c) => (
              <li key={c.id} className="text-[15px]">
                <span className="text-muted">{shortDate(c.date)}: </span>
                {c.text}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] text-muted">Nothing on your calendar changes without your OK.</p>
        </Card>
      )}

      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[18px] font-semibold md:text-[20px]">{title}</h2>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => setOffset((o) => o - 1)} aria-label={`Previous ${view}`} disabled={offset <= 0}>
            <ChevronLeft size={20} />
          </Button>
          <Button variant="soft" size="sm" onClick={() => setOffset(0)} disabled={offset === 0}>
            Today
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setOffset((o) => o + 1)} aria-label={`Next ${view}`} disabled={view === "week" ? offset >= 4 : offset >= 1}>
            <ChevronRight size={20} />
          </Button>
        </div>
      </div>

      {view === "week" ? (
        <Week days={days} meetings={ws.meetings} isAway={isAway} today={today} />
      ) : (
        <Month days={days} meetings={ws.meetings} isAway={isAway} today={today} month={days[10].getMonth()} />
      )}

      <ul className="mt-5 flex flex-wrap gap-4 text-[14px] text-muted" aria-label="Calendars">
        {ws.data.calendars
          .filter((c) => ws.calendarVisible(c))
          .map((c) => (
            <li key={c} className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: ws.calendarColor(c) }} aria-hidden="true" />
              {c}
            </li>
          ))}
      </ul>
    </div>
  );
}

type GridProps = { days: Date[]; meetings: Meeting[]; isAway: (d: Date) => boolean; today: Date };

function Week({ days, meetings, isAway, today }: GridProps) {
  const { calendarColor, kidOf } = useWorkspace();
  const color = (m: Meeting) => calendarColor(m.calendar ?? "Personal");
  return (
    <ol className="grid grid-cols-1 gap-3 md:grid-cols-7 md:gap-2">
      {days.map((d) => {
        const list = meetingsOn(meetings, d);
        const away = isAway(d);
        const isToday = +d === +today;
        return (
          <li key={+d} className={`rounded-2xl border p-3 md:min-h-[260px] ${away ? "border-away bg-away/40" : "border-line bg-surface"} ${isToday ? "ring-2 ring-primary" : ""}`}>
            <h3 className="mb-2 flex items-baseline justify-between gap-2 md:block">
              <span className="text-[15px] font-semibold">{d.toLocaleDateString(undefined, { weekday: "short" })}</span>{" "}
              <span className={`text-[15px] md:block md:text-[22px] ${isToday ? "font-semibold text-primary" : "text-muted md:text-ink"}`}>{d.getDate()}</span>
              {away && <span className="text-[13px] text-away-ink md:block">Away</span>}
            </h3>
            {list.length === 0 ? (
              <p className="text-[14px] text-muted">Free</p>
            ) : (
              <>
                {list.some((m) => m.allDay) && (
                  <ul className="mb-2 space-y-1 border-b border-line pb-2" aria-label="All-day">
                    {list
                      .filter((m) => m.allDay)
                      .map((m) => (
                        <li key={m.id} className="truncate rounded-md px-2 py-1 text-[13px] font-medium" style={{ background: `color-mix(in srgb, ${kidOf(m)?.color ?? color(m)} 18%, transparent)` }}>
                          {kidOf(m) ? `${kidOf(m)!.name} · ${kidOf(m)!.title}` : m.title}
                        </li>
                      ))}
                  </ul>
                )}
                <ul className="space-y-1.5">
                  {list
                    .filter((m) => !m.allDay)
                    .map((m) => (
                      <li key={m.id} className="rounded-lg bg-bg px-2.5 py-1.5" style={{ boxShadow: `inset 3px 0 0 ${kidOf(m)?.color ?? color(m)}` }}>
                        <span className="block text-[13px] text-muted tabular-nums">{startLabel(m)}</span>
                        <span className="block text-[14px] leading-snug font-medium">{kidOf(m) ? `${kidOf(m)!.name} · ${kidOf(m)!.title}` : m.title}</span>
                      </li>
                    ))}
                </ul>
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Month({ days, meetings, isAway, today, month }: GridProps & { month: number }) {
  const { calendarColor } = useWorkspace();
  const color = (m: Meeting) => calendarColor(m.calendar ?? "Personal");
  const heads = days.slice(0, 7).map((d) => d.toLocaleDateString(undefined, { weekday: "short" }));
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="grid grid-cols-7 border-b border-line text-center text-[13px] text-muted" aria-hidden="true">
        {heads.map((h) => (
          <div key={h} className="py-2">
            {h}
          </div>
        ))}
      </div>
      <ol className="grid grid-cols-7">
        {days.map((d) => {
          const list = meetingsOn(meetings, d);
          const inMonth = d.getMonth() === month;
          const isToday = +d === +today;
          const away = isAway(d);
          const label = `${d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}: ${away ? "away, " : ""}${list.length} ${list.length === 1 ? "event" : "events"}`;
          return (
            <li
              key={+d}
              aria-label={label}
              className={`min-h-[64px] border-line p-1 md:min-h-[112px] md:p-2 [&:not(:nth-child(7n))]:border-r [&:nth-child(n+8)]:border-t ${away ? "bg-away/40" : ""} ${inMonth ? "" : "opacity-40"}`}
            >
              <span className={`inline-grid h-7 w-7 place-items-center rounded-full text-[14px] tabular-nums ${isToday ? "bg-primary font-semibold text-primary-contrast" : ""}`} aria-hidden="true">
                {d.getDate()}
              </span>
              {/* Phone: dots. Larger screens: titles. */}
              <span className="mt-1 flex flex-wrap gap-1 md:hidden" aria-hidden="true">
                {list.slice(0, 4).map((m) => (
                  <span key={m.id} className="h-1.5 w-1.5 rounded-full" style={{ background: color(m) }} />
                ))}
              </span>
              <ul className="mt-1 hidden space-y-0.5 md:block" aria-hidden="true">
                {list.slice(0, 3).map((m) =>
                  m.allDay ? (
                    <li key={m.id} className="truncate rounded px-1.5 text-[12px]" style={{ background: `color-mix(in srgb, ${color(m)} 18%, transparent)` }}>
                      {m.title}
                    </li>
                  ) : (
                    <li key={m.id} className="flex items-center gap-1.5 truncate text-[12px]">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color(m) }} />
                      <span className="truncate">{m.title}</span>
                    </li>
                  ),
                )}
                {list.length > 3 && <li className="text-[12px] text-muted">+{list.length - 3} more</li>}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
