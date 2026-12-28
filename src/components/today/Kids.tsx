"use client";

import { addDays, startLabel } from "@/lib/time";
import type { Custody, KidMatch } from "@/lib/family";
import type { Meeting } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

/** A child's initial in their colour. */
export function KidDot({ kid, size = 26 }: { kid: KidMatch; size?: number }) {
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-full font-bold text-white"
      style={{ background: kid.color, width: size, height: size, fontSize: Math.round(size * 0.48) }}
      aria-hidden="true"
    >
      {kid.name[0]?.toUpperCase()}
    </span>
  );
}

export function custodyLabel(c: Custody, otherName: string | undefined) {
  return c === "you" ? "With you" : `With ${otherName || "other parent"}`;
}

const tone = (c: Custody) => (c === "you" ? "bg-primary-soft text-primary" : "bg-kids-other text-kids-other-ink");

/** "Kids: With you" tag for a day card. */
export function CustodyTag({ day }: { day: Date }) {
  const { custodyOn, family } = useWorkspace();
  const c = custodyOn(day);
  if (!c) return null;
  return <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${tone(c)}`}>Kids: {custodyLabel(c, family?.otherName)}</span>;
}

/** The week's custody days as a strip under the greeting. */
export function CustodyStrip({ today }: { today: Date }) {
  const { custodyOn, family } = useWorkspace();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  if (!days.some((d) => custodyOn(d))) return null;
  return (
    <ol className="mt-4 grid grid-cols-7 gap-1 md:gap-1.5" aria-label="Who has the kids this week">
      {days.map((d) => {
        const c = custodyOn(d);
        const label = c ? custodyLabel(c, family?.otherName) : "Not set";
        return (
          <li key={+d} className={`rounded-xl px-1 py-1.5 text-center text-[12px] md:px-2.5 md:py-2 md:text-left md:text-[14px] ${c ? tone(c) : "bg-line/40 text-muted"}`}>
            <span className="block text-[12px] font-semibold opacity-80 md:text-[13px]">
              <span className="md:hidden">{d.toLocaleDateString(undefined, { weekday: "narrow" })}</span>
              <span className="hidden md:inline">{`${d.toLocaleDateString(undefined, { weekday: "short" })} ${d.getDate()}`}</span>
            </span>
            <span className="md:hidden">{c === "you" ? "You" : c ? family?.otherName || "Other" : "–"}</span>
            <span className="hidden md:inline">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** "Kids this week", grouped by child. */
export function KidsCard({ meetings, today }: { meetings: Meeting[]; today: Date }) {
  const { family, kidOf, custodyOn } = useWorkspace();
  if (!family?.kids.some((k) => k.trim())) return null;
  const end = +addDays(today, 7);
  const byKid = new Map<string, { kid: KidMatch; items: { m: Meeting; title: string }[] }>();
  for (const m of meetings) {
    const t = +new Date(m.start);
    if (t < +today || t >= end) continue;
    const kid = kidOf(m);
    if (!kid) continue;
    if (!byKid.has(kid.name)) byKid.set(kid.name, { kid, items: [] });
    byKid.get(kid.name)!.items.push({ m, title: kid.title });
  }
  const groups = family.kids.map((k) => byKid.get(k.trim())).filter((g) => !!g);
  const when = (m: Meeting) => {
    const d = new Date(m.start);
    const day = +addDays(today, 1) > +d ? "Today" : d.toLocaleDateString(undefined, { weekday: "short" });
    const c = custodyOn(d);
    return `${day} ${startLabel(m)}${c === "other" ? ` · with ${family.otherName || "other parent"}` : ""}`;
  };
  return (
    <section aria-labelledby="kids-h" className="rounded-2xl border border-line bg-surface p-5">
      <h2 id="kids-h" className="mb-3 text-[20px] font-semibold">
        Kids this week
      </h2>
      {groups.length === 0 ? (
        <p className="text-[15px] text-muted">Nothing for the kids this week.</p>
      ) : (
        <ul className="space-y-4">
          {groups.map(({ kid, items }) => (
            <li key={kid.name}>
              <div className="flex items-center gap-2.5">
                <KidDot kid={kid} />
                <span className="text-[17px] font-semibold">{kid.name}</span>
                <span className="text-[14px] text-muted">
                  {items.length} {items.length === 1 ? "event" : "events"}
                </span>
              </div>
              <ul className="mt-1.5 ml-[13px] space-y-1 border-l-2 pl-[23px] text-[14px]" style={{ borderColor: `${kid.color}55` }}>
                {items.map(({ m, title }) => (
                  <li key={m.id}>
                    <span className="font-semibold">{title}</span> <span className="text-muted">· {when(m)}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
