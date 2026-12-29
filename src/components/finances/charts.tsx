"use client";

// Hand-drawn SVG charts for Finances: no chart library, sized to their container.
import { useCallback, useId, useState, type ReactNode } from "react";
import { axisTicks, changes, compactSigned, flowOf, monthName, signed, usd, type FinanceMonth, type FlowLine } from "@/lib/finances";

const UP = "var(--money-in)";
const DOWN = "var(--money-out)";
const LABEL = "fill-muted text-[13px]";
const VALUE = "fill-ink text-[13px] font-semibold";

/** Renders its child with the container's width, so labels stay readable at any size. */
function Sized({ children }: { children: (width: number) => ReactNode }) {
  const [width, setWidth] = useState(0);
  const ref = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="w-full">
      {width > 0 && children(width)}
    </div>
  );
}

/** A bar from the baseline with its far end rounded. h may be negative (hangs down). */
function Bar({ x, y0, w, h, fill }: { x: number; y0: number; w: number; h: number; fill: string }) {
  const a = Math.max(Math.abs(h), 1);
  const r = Math.min(4, a);
  const s = h < 0 ? 1 : -1; // screen direction
  return <path d={`M${x} ${y0}v${s * (a - r)}q0 ${s * r} ${r} ${s * r}h${w - 2 * r}q${r} 0 ${r} ${-s * r}v${-s * (a - r)}z`} fill={fill} />;
}

const tickLabel = (t: number) => (Math.abs(t) >= 1e6 ? `$${t / 1e6}M` : Math.abs(t) >= 1000 ? `${t < 0 ? "−" : ""}$${Math.abs(t) / 1000}K` : `${t < 0 ? "−" : ""}$${Math.abs(t)}`);

/** Net assets by month, with each month's change underneath on its own scale. */
export function NetChart({ months: all }: { months: FinanceMonth[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <Sized>
      {(w) => {
        const n = w < 560 ? 6 : 12;
        const diffs = changes(all).slice(-n);
        const months = all.slice(-n);
        const L = 52;
        const slot = (w - L) / Math.max(months.length, w < 560 ? 4 : 6);
        const bw = Math.min(24, slot * 0.55);
        const x = (i: number) => L + i * slot + (slot - bw) / 2;
        const ticks = axisTicks(Math.min(...months.map((m) => m.net)), Math.max(...months.map((m) => m.net)));
        const [lo, hi] = [ticks[0], ticks[ticks.length - 1]];
        const top = 26;
        const H = 190;
        const y = (v: number) => top + ((hi - v) / (hi - lo)) * H;
        const active = Math.max(0, picked ? months.findIndex((m) => m.month === picked) : months.length - 1);
        const biggest = Math.max(1, ...diffs.map((d) => Math.abs(d ?? 0)));
        const hasUp = diffs.some((d) => (d ?? 0) > 0);
        const k = 56 / biggest;
        const title = top + H + 34;
        const zero = title + (hasUp ? 86 : 20);
        const known = diffs.some((d) => d !== null);
        const deepest = Math.max(0, ...diffs.map((d) => -(d ?? 0))) * k;
        const names = zero + (deepest ? deepest + 42 : known ? 22 : 32);
        return (
          <svg width={w} height={names + 8} role="group" aria-label="Net assets by month and the change each month">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={L} x2={w} y1={y(t)} y2={y(t)} stroke="var(--border)" />
                <text x={L - 8} y={y(t) + 4} textAnchor="end" className={LABEL}>
                  {tickLabel(t)}
                </text>
              </g>
            ))}
            {months.map((m, i) => (
              <Bar key={m.month} x={x(i)} y0={y(0)} w={bw} h={(m.net / (hi - lo)) * H} fill={i === active ? UP : "var(--chart-fill)"} />
            ))}
            <text x={0} y={title} className={VALUE}>
              Change each month
            </text>
            {!known && (
              <text x={0} y={title + 24} className={LABEL}>
                {`Starts in ${monthName(nextMonth(months[0].month), "long").split(" ")[0]}, once there are two months.`}
              </text>
            )}
            {known && <line x1={L} x2={w} y1={zero} y2={zero} stroke="var(--text-muted)" opacity={0.5} />}
            {months.map((m, i) => {
              const d = diffs[i];
              return (
                <g key={m.month}>
                  {d !== null && Math.round(d) !== 0 && <Bar x={x(i)} y0={zero} w={bw} h={d * k} fill={d > 0 ? UP : DOWN} />}
                  {d !== null && (
                    <text x={x(i) + bw / 2} y={d >= 0 ? zero - d * k - 6 : zero - d * k + 16} textAnchor="middle" className="fill-muted text-[12px]">
                      {compactSigned(d)}
                    </text>
                  )}
                  <text x={x(i) + bw / 2} y={names} textAnchor="middle" className={i === active ? VALUE : LABEL}>
                    {monthName(m.month)}
                  </text>
                </g>
              );
            })}
            <text
              x={Math.min(w, Math.max(L + 40, x(active) + bw / 2 + 36))}
              y={y(Math.max(0, months[active].net)) - 8}
              textAnchor="end"
              className={VALUE}
              stroke="var(--surface)"
              strokeWidth={5}
              paintOrder="stroke"
            >
              {usd(months[active].net)}
            </text>
            {/* Whole-column targets: hover, tap or tab to read any month. */}
            {months.map((m, i) => (
              <rect
                key={m.month}
                x={L + i * slot}
                y={0}
                width={slot}
                height={names + 8}
                fill="transparent"
                tabIndex={0}
                role="img"
                aria-label={`${monthName(m.month, "long")}: ${usd(m.net)}${diffs[i] === null ? "" : `, ${signed(diffs[i]!)}`}`}
                onPointerEnter={() => setPicked(m.month)}
                onPointerLeave={(e) => e.pointerType === "mouse" && setPicked(null)}
                onClick={() => setPicked(m.month)}
                onFocus={() => setPicked(m.month)}
              />
            ))}
          </svg>
        );
      }}
    </Sized>
  );
}

function nextMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** Six small bars for the Today card. */
export function MiniBars({ months }: { months: FinanceMonth[] }) {
  const show = months.slice(-6);
  const lo = Math.min(0, ...show.map((m) => m.net));
  const hi = Math.max(1, ...show.map((m) => m.net));
  return (
    <div className="flex" role="img" aria-label={show.map((m) => `${monthName(m.month)} ${usd(m.net)}`).join(", ")}>
      {show.map((m, i) => (
        <div key={m.month} className="flex flex-1 flex-col items-center" aria-hidden="true">
          <div className="flex h-[64px] w-full items-end justify-center border-b border-line">
            <div className="w-[22px] rounded-t" style={{ height: `${Math.max(2, ((m.net - lo) / (hi - lo)) * 100)}%`, background: i === show.length - 1 ? UP : "var(--chart-fill)" }} />
          </div>
          <span className="mt-1 text-[13px] text-muted">{monthName(m.month)}</span>
        </div>
      ))}
    </div>
  );
}

const COLOR: Record<FlowLine["kind"], string> = { in: UP, saved: UP, left: UP, spent: DOWN, drawn: DOWN, unsorted: "var(--money-unsorted)" };
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Where a month's income went: groups, then subcategories. Phones start at total income so labels fit. */
export function Sankey({ month }: { month: FinanceMonth }) {
  const hatch = useId().replace(/:/g, "");
  const { sources, groups, rest, total } = flowOf(month);
  if (!total) return <p className="py-6 text-[15px] text-muted">Nothing recorded for {monthName(month.month, "long")} yet.</p>;
  return (
    <Sized>
      {(w) => {
        const phone = w < 560;
        const wide = w >= 760;
        const NODE = 12;
        const GAP = phone ? 19 : 21; // room for one label line
        const BREAK = 14; // extra space between groups
        const k = (phone ? 300 : 340) / total;
        const h = (v: number) => Math.max(1, v * k);
        const top = 26;
        const right = phone ? 160 : 215;
        const xOut = w - right;
        const xIn = wide ? 140 : 0; // sources need the wide layout
        const xMid = wide ? Math.round(xIn + (xOut - xIn) * 0.3) : 0;
        const xGroup = Math.round(xMid + (xOut - xMid) * (phone ? 0.42 : 0.5));

        // Right column: each group's subcategories, then the rest. A group's bar sits beside the middle of its own.
        let y = top;
        let from = 0;
        const place = (amounts: number[]) => {
          const at = amounts.map((a) => {
            const start = y;
            y += h(a) + GAP;
            return start;
          });
          const size = amounts.reduce((s, a) => s + h(a), 0);
          const end = y - GAP;
          const start = at[0];
          y += BREAK;
          const block = { at, size, mid: (start + end - size) / 2, from };
          from += size;
          return block;
        };
        const blocks = groups.map((g) => ({ g, ...place(g.subs.map((s) => s.amount)) }));
        const ends = rest.map((l) => ({ l, ...place([l.amount]) }));
        const inH = from;
        const outH = y - GAP - BREAK - top;
        const inGap = 30;
        const srcH = sources.reduce((s, l) => s + h(l.amount), 0) + inGap * (sources.length - 1);
        const height = Math.max(outH, wide ? srcH : 0) + top + 12;
        const yMid = top + (outH - inH) / 2;
        const before = (lines: { amount: number }[], i: number, gap = 0) => lines.slice(0, i).reduce((s, l) => s + h(l.amount) + gap, 0);
        const ySrc = Math.max(top, yMid - (inGap * (sources.length - 1)) / 2);

        const ribbon = (xa: number, ya: number, xb: number, yb: number, t: number, color: string, key: string) => {
          const c = (xa + xb) / 2;
          return <path key={key} d={`M${xa} ${ya}C${c} ${ya} ${c} ${yb} ${xb} ${yb}v${t}C${c} ${yb + t} ${c} ${ya + t} ${xa} ${ya + t}z`} fill={color} opacity={0.32} />;
        };
        const label = phone ? "text-[13px]" : "text-[15px]";
        const end = (name: string, amount: number, yy: number, fill: string, key: string) => (
          <g key={key}>
            <rect x={xOut} y={yy} width={NODE} height={h(amount)} rx={Math.min(3, h(amount) / 2)} fill={fill} />
            <text x={xOut + NODE + 8} y={yy + h(amount) / 2 + 5} className={`fill-muted ${label}`}>
              {clip(name, phone ? 14 : 18)} <tspan className="fill-ink font-semibold">{usd(amount)}</tspan>
            </text>
          </g>
        );
        const spoken = [...groups.map((g) => `${g.name} ${usd(g.amount)} (${g.subs.map((s) => `${s.name} ${usd(s.amount)}`).join(", ")})`), ...rest.map((l) => `${l.name} ${usd(l.amount)}`)];
        return (
          <svg width={w} height={height} role="img" aria-label={`${monthName(month.month, "long")}: ${spoken.join(", ")}`}>
            <defs>
              <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="6" height="6" fill="var(--money-unsorted)" />
                <rect width="2" height="6" fill="var(--surface)" />
              </pattern>
            </defs>
            {blocks.map((b) => (
              <g key={b.g.name}>
                {ribbon(xMid + NODE, yMid + b.from, xGroup, b.mid, b.size, DOWN, "in")}
                {b.g.subs.map((s, i) => ribbon(xGroup + NODE, b.mid + before(b.g.subs, i), xOut, b.at[i], h(s.amount), DOWN, s.name))}
              </g>
            ))}
            {ends.map((e) => (
              <g key={e.l.name}>
                {/* Not spending, so it runs past the group column without a bar. */}
                {ribbon(xMid + NODE, yMid + e.from, xGroup, e.at[0], e.size, COLOR[e.l.kind], "a")}
                <rect x={xGroup} y={e.at[0]} width={xOut - xGroup} height={e.size} fill={COLOR[e.l.kind]} opacity={0.32} />
              </g>
            ))}
            {wide &&
              sources.map((s, i) => {
                const yy = ySrc + before(sources, i, inGap);
                return (
                  <g key={`${s.kind}-${s.name}`}>
                    {ribbon(xIn + NODE, yy, xMid, yMid + before(sources, i), h(s.amount), COLOR[s.kind], "r")}
                    <rect x={xIn} y={yy} width={NODE} height={h(s.amount)} rx={3} fill={COLOR[s.kind]} />
                    <text x={xIn - 10} y={yy + h(s.amount) / 2 - 3} textAnchor="end" className={`fill-muted ${label}`}>
                      {clip(s.name, 16)}
                    </text>
                    <text x={xIn - 10} y={yy + h(s.amount) / 2 + 16} textAnchor="end" className={`fill-ink font-semibold ${label}`}>
                      {usd(s.amount)}
                    </text>
                  </g>
                );
              })}
            <rect x={xMid} y={yMid} width={NODE} height={inH} rx={3} fill={UP} />
            <text x={wide ? xMid + NODE / 2 : 0} y={yMid - 10} textAnchor={wide ? "middle" : "start"} className={`fill-ink font-semibold ${label}`} stroke="var(--surface)" strokeWidth={4} strokeLinejoin="round" paintOrder="stroke">
              {sources.some((s) => s.kind === "drawn") ? "Money used" : "Income"} {usd(total)}
            </text>
            {blocks.map((b) => (
              <g key={b.g.name}>
                <rect x={xGroup} y={b.mid} width={NODE} height={b.size} rx={Math.min(3, b.size / 2)} fill={DOWN} />
                {b.g.subs.map((s, i) => end(s.name, s.amount, b.at[i], DOWN, s.name))}
                {/* Beside its bar, with an outline so it reads over the ribbons. */}
                <text x={xGroup - 7} y={b.mid + b.size / 2 - 3} textAnchor="end" className={`fill-ink font-semibold ${label}`} stroke="var(--surface)" strokeWidth={4} strokeLinejoin="round" paintOrder="stroke">
                  {clip(b.g.name, phone ? 9 : 16)}
                  <tspan x={xGroup - 7} dy={phone ? 16 : 18}>
                    {usd(b.g.amount)}
                  </tspan>
                </text>
              </g>
            ))}
            {ends.map((e) => end(e.l.name, e.l.amount, e.at[0], e.l.kind === "unsorted" ? `url(#${hatch})` : COLOR[e.l.kind], e.l.name))}
          </svg>
        );
      }}
    </Sized>
  );
}
