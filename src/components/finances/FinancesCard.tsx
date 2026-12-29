"use client";

import { Eye } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { billsTotal, changes, investmentsDue, signed, usd, type FinanceData } from "@/lib/finances";
import { formatClock } from "@/lib/time";
import { useWorkspace } from "@/lib/workspace";
import { MiniBars } from "./charts";

const REHIDE_MS = 60_000;

/** Small money card on Today. Blurred until tapped; blurs again after a minute or when you leave. */
export function FinancesCard({ now }: { now: Date }) {
  const f = useWorkspace().data.finances;
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!shown) return;
    const hide = () => setShown(false);
    const onHide = () => document.hidden && hide();
    const t = setTimeout(hide, REHIDE_MS);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [shown]);

  const ok = f?.status === "ok";
  return (
    <section aria-labelledby="finances-h" className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="finances-h" className="text-[20px] font-semibold">
          Finances
        </h2>
        {ok && shown && (
          <button type="button" onClick={() => setShown(false)} className="-my-2 min-h-[44px] text-[14px] text-muted hover:text-ink">
            as of {formatClock(new Date(f.asOf))} · <span className="font-semibold">Hide</span>
          </button>
        )}
      </div>
      {!ok ? (
        <p className="mt-1 text-[15px] text-muted">
          {f?.status === "error" ? f.error : "Connect YNAB to see your money here."}{" "}
          <Link href="/finances" className="font-semibold text-primary">
            {f?.status === "error" ? "Details" : "How to connect"}
          </Link>
        </p>
      ) : shown ? (
        <Figures f={f} />
      ) : (
        <Glass onShow={() => setShown(true)} />
      )}
      {ok && investmentsDue(f, now) && <p className="mt-3 border-t border-line pt-3 text-[14px] text-muted">Time to update your investment balances in YNAB for {now.toLocaleDateString("en-US", { month: "long" })}.</p>}
    </section>
  );
}

function Figures({ f }: { f: FinanceData }) {
  const change = changes(f.months).at(-1);
  return (
    <>
      <p className="mt-1 text-[32px] leading-tight font-semibold tracking-[-0.02em]">{usd(f.net)}</p>
      <p className="text-[14px] text-muted">Net assets{change != null && ` · ${signed(change)} this month`}</p>
      {f.months.length > 0 && (
        <div className="mt-3">
          <MiniBars months={f.months} />
        </div>
      )}
      <dl className="mt-3 text-[15px]">
        <Row label="Bank" value={usd(f.bank)} />
        <Row label="Bills, next 14 days" value={usd(billsTotal(f))} />
      </dl>
      <Link href="/finances" className="inline-flex min-h-[44px] items-center text-[15px] font-semibold text-primary">
        See all finances →
      </Link>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-t border-line py-2.5">
      <dt>{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/** The frosted state draws stand-in shapes, never your real figures. */
function Glass({ onShow }: { onShow: () => void }) {
  return (
    <button type="button" onClick={onShow} aria-label="Show finances" className="relative mt-1 block w-full cursor-pointer overflow-hidden rounded-xl text-left">
      <span aria-hidden="true" className="block opacity-70 blur-[9px] select-none">
        <span className="block h-9 w-44 rounded bg-ink/60" />
        <span className="mt-3 block h-3 w-56 max-w-full rounded bg-muted/50" />
        <span className="mt-6 flex h-16 items-end justify-around">
          {[52, 55, 50, 57, 60, 64].map((h, i) => (
            <span key={h} className="w-6 rounded-t" style={{ height: h, background: i === 5 ? "var(--money-in)" : "var(--chart-fill)" }} />
          ))}
        </span>
        <span className="mt-8 block h-4 w-full rounded bg-muted/30" />
        <span className="mt-6 mb-3 block h-4 w-full rounded bg-muted/30" />
      </span>
      <span className="absolute inset-0 grid place-items-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-5 py-2.5 text-[15px] font-semibold shadow-[0_2px_10px_rgba(0,0,0,0.07)]">
          <Eye size={18} aria-hidden="true" /> Show
        </span>
      </span>
    </button>
  );
}
