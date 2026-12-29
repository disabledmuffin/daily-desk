"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, Card, PageHeader, shortDate } from "@/components/ui/kit";
import { againstUsual, changes, flowOf, investmentsDue, monthName, signed, usd, type FinanceData, type FinanceMonth } from "@/lib/finances";
import { useWorkspace } from "@/lib/workspace";
import { NetChart, Sankey } from "./charts";

const GUIDE = "https://github.com/disabledmuffin/daily-desk/blob/main/apps-script/README.md#7-optional-finances-from-ynab";

export function FinancesView() {
  const ws = useWorkspace();
  const [hidden, setHidden] = useState(false);
  if (!ws.hydrated) return null;
  const f = ws.data.finances;
  if (f?.status !== "ok") return <NotConnected error={f?.status === "error" ? f.error : undefined} />;
  const asOf = new Date(f.asOf).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" });
  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader
        title="Finances"
        sub={ws.backend.kind === "demo" ? "Made-up demo figures" : `From YNAB, as of ${asOf}`}
        right={<Button onClick={() => setHidden((h) => !h)}>{hidden ? "Show amounts" : "Hide amounts"}</Button>}
      />
      {f.error && <p className="mb-5 rounded-xl bg-away px-4 py-3 text-[15px] text-away-ink">These figures are from the last good sync. {f.error}</p>}
      {/* Hidden means not drawn, so nothing can be read through the blur. */}
      {hidden ? <Card className="px-5 py-16 text-center text-muted">Amounts are hidden.</Card> : <Figures f={f} />}
    </div>
  );
}

function Figures({ f }: { f: FinanceData }) {
  const now = new Date();
  const change = changes(f.months).at(-1);
  return (
    <div className="space-y-5">
      <Card className="p-5">
        <p className="text-[14px] text-muted">Net assets</p>
        <p className="text-[36px] leading-tight font-semibold tracking-[-0.02em] md:text-[48px]">{usd(f.net)}</p>
        <p className="flex flex-wrap gap-x-3 text-[14px] text-muted">
          {change != null && <span>{signed(change)} this month</span>}
          <span>Bank {usd(f.bank)}</span>
          <span>Cards {usd(f.cards)}</span>
          <span>Investments {usd(f.investments)}</span>
        </p>
        {investmentsDue(f, now) && (
          <p className="mt-2 text-[14px]">
            {f.investmentsUpdated ? `Investment balances were last updated ${shortDate(f.investmentsUpdated)}.` : "Investment balances haven’t been updated in YNAB yet."} In YNAB, open each account, choose Reconcile and enter today’s value.
          </p>
        )}
        <div className="mt-4">{f.months.length ? <NetChart months={f.months} /> : <p className="py-4 text-[15px] text-muted">The monthly charts start in January 2027.</p>}</div>
      </Card>
      {f.months.length > 0 && <Income months={f.months} />}
      <div className="grid gap-5 md:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-2 text-[20px] font-semibold">Next 14 days</h2>
          {f.upcoming.length ? (
            <Lines rows={f.upcoming.map((u, i) => ({ key: `${u.date}-${i}`, name: u.name, note: shortDate(u.date), value: signed(u.amount) }))} />
          ) : (
            <p className="text-[15px] text-muted">Nothing scheduled in YNAB.</p>
          )}
        </Card>
        {f.months.length > 0 && (
          <Card className="p-5">
            <h2 className="mb-2 text-[20px] font-semibold">{f.months.length > 1 ? "This month against usual" : "This month so far"}</h2>
            <Lines rows={againstUsual(f.months).map((r) => ({ key: r.name, name: r.name, note: r.usual === null ? "" : `usually ${usd(r.usual)}`, value: usd(r.amount) }))} />
          </Card>
        )}
      </div>
    </div>
  );
}

function Income({ months }: { months: FinanceMonth[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const at = Math.max(0, picked ? months.findIndex((m) => m.month === picked) : months.length - 1);
  const m = months[at];
  const step = (d: number) => setPicked(months[at + d].month);
  const arrow = "grid h-11 w-11 place-items-center rounded-lg text-ink hover:text-primary disabled:opacity-30";
  const flow = flowOf(m, Infinity);
  const drawn = flow.sources.find((s) => s.kind === "drawn");
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 className="text-[20px] font-semibold">Where my income went</h2>
        <div className="-ml-3 flex items-center sm:ml-0">
          <button type="button" className={arrow} aria-label="Earlier month" disabled={at === 0} onClick={() => step(-1)}>
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-[8.5rem] text-center text-[15px] font-semibold" aria-live="polite">
            {monthName(m.month, "long")}
          </span>
          <button type="button" className={arrow} aria-label="Later month" disabled={at === months.length - 1} onClick={() => step(1)}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <p className="mt-1 mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
        <Key color="var(--money-in)">In or kept</Key>
        <Key color="var(--money-out)">Spent</Key>
        {m.toSort > 0 && <Key color="var(--money-unsorted)">No category yet</Key>}
      </p>
      <Sankey month={m} />
      {drawn && <p className="mt-3 text-[14px]">{usd(drawn.amount)} more went out than came in, so it came from your balances.</p>}
      {m.toSort > 0 && (
        <p className="mt-3 text-[14px] text-muted">
          {m.toSort} {m.toSort === 1 ? "transaction needs" : "transactions need"} a category in{" "}
          <a href="https://app.ynab.com" target="_blank" rel="noreferrer" className="font-semibold text-primary">
            YNAB
          </a>
          .
        </p>
      )}
      <details className="mt-3 border-t border-line pt-1">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-[15px] font-semibold text-primary">Every category</summary>
        <div className="gap-x-8 md:columns-2">
          <Group name="Money in" amount={flow.total}>
            <Lines rows={flow.sources.map((s) => ({ key: `${s.kind}-${s.name}`, name: s.name, note: "", value: usd(s.amount) }))} />
          </Group>
          {flow.groups.map((g) => (
            <Group key={g.name} name={g.name} amount={g.amount}>
              {g.subs.map((s) => (
                <div key={s.name} className="border-t border-line py-2.5 text-[15px]">
                  <p className="flex items-baseline justify-between gap-3">
                    {s.name} <span className="font-semibold tabular-nums">{usd(s.amount)}</span>
                  </p>
                  {(s.lines.length > 1 || s.lines[0].name !== s.name) && (
                    <p className="text-[14px] text-muted">{s.lines.map((l) => (s.lines.length > 1 ? `${l.name} ${usd(l.amount)}` : l.name)).join(" · ")}</p>
                  )}
                </div>
              ))}
            </Group>
          ))}
          {flow.rest.length > 0 && (
            <Group name="Not spent or not sorted">
              <Lines rows={flow.rest.map((l) => ({ key: l.kind, name: l.name, note: "", value: usd(l.amount) }))} />
            </Group>
          )}
        </div>
      </details>
    </Card>
  );
}

function Group({ name, amount, children }: { name: string; amount?: number; children: ReactNode }) {
  return (
    <section className="mb-5 break-inside-avoid">
      <h3 className="flex items-baseline justify-between gap-3 pb-1.5 text-[16px] font-semibold">
        {name} {amount !== undefined && <span className="tabular-nums">{usd(amount)}</span>}
      </h3>
      {children}
    </section>
  );
}

function Key({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-3 w-3 rounded-[3px]" style={{ background: color }} aria-hidden="true" />
      {children}
    </span>
  );
}

function Lines({ rows }: { rows: { key: string; name: string; note: string; value: string }[] }) {
  return (
    <ul className="text-[15px]">
      {rows.map((r) => (
        <li key={r.key} className="flex items-baseline justify-between gap-3 border-t border-line py-2.5">
          <span className="min-w-0">
            {r.name} {r.note && <span className="text-[14px] whitespace-nowrap text-muted">{r.note}</span>}
          </span>
          <span className="font-semibold tabular-nums">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

function NotConnected({ error }: { error?: string }) {
  return (
    <div className="mx-auto max-w-[800px]">
      <PageHeader title="Finances" sub="Net assets, where your income went, and what’s coming up." />
      <Card className="p-5">
        <h2 className="text-[18px] font-semibold">{error ? "YNAB couldn’t be read" : "Connect YNAB"}</h2>
        <p className="mt-1 text-[15px] text-muted">
          {error ?? "Your YNAB access token goes in your own Google script, never in this app. Paste in the newest Code.gs, add the token as a script property, then sync."}
        </p>
        <a href={GUIDE} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-[44px] items-center text-[15px] font-semibold text-primary">
          Open the setup steps
        </a>
      </Card>
    </div>
  );
}
