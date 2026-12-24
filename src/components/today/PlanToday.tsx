"use client";

import { Check } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { useWorkspace } from "@/lib/workspace";

/**
 * "Plan today" checklist (spec §5.1). Tick to complete (logged to History),
 * drag to reorder, or Alt + ↑/↓ on a focused row.
 */
export function PlanToday() {
  const { data, toggleTask, moveTask } = useWorkspace();
  const plan = data.plan;
  const [dragId, setDragId] = useState<string | null>(null);

  function onKey(e: KeyboardEvent, id: string, i: number) {
    if (!e.altKey) return;
    if (e.key === "ArrowUp") moveTask(id, i - 1);
    else if (e.key === "ArrowDown") moveTask(id, i + 1);
    else return;
    e.preventDefault();
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`#plan-${id} input`)?.focus());
  }

  return (
    <section aria-labelledby="plan-h">
      <h2 id="plan-h" className="mb-4 font-serif text-[26px] font-semibold tracking-[-0.01em] lg:text-[30px]">
        Plan today
      </h2>
      {plan.length === 0 && <p className="rounded-2xl border border-line bg-surface px-4 py-4 text-muted">Nothing due today. To-dos due today or overdue show up here.</p>}
      <ul className={`rounded-2xl border border-line bg-surface px-3 lg:px-3.5 ${plan.length === 0 ? "hidden" : ""}`} aria-describedby="plan-help">
        {plan.map((t, i) => (
          <li
            key={t.id}
            draggable
            onDragStart={() => setDragId(t.id)}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragId && dragId !== t.id) moveTask(dragId, i);
            }}
            onDragEnd={() => setDragId(null)}
            className={`border-line not-last:border-b ${dragId === t.id ? "opacity-50" : ""}`}
          >
            <label
              id={`plan-${t.id}`}
              tabIndex={-1}
              onKeyDown={(e) => onKey(e, t.id, i)}
              className="flex min-h-[64px] cursor-pointer items-center gap-4 px-2 py-3"
            >
              <input type="checkbox" checked={t.done} onChange={() => toggleTask(t.id)} className="peer sr-only" />
              <span
                aria-hidden="true"
                className={`grid h-[24px] w-[24px] shrink-0 place-items-center rounded-[6px] border-[1.5px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus-ring)] ${
                  t.done ? "border-primary bg-primary text-primary-contrast" : "border-muted/60 bg-surface"
                }`}
              >
                {t.done && <Check size={16} strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[17px] font-semibold lg:text-[18px] ${t.done ? "text-muted line-through" : ""}`}>{t.title}</span>
                <span className="block text-[14px] text-muted">{t.reason}</span>
              </span>
              {t.estimateMin > 0 && <span className="shrink-0 text-[15px] text-muted tabular-nums lg:text-[16px]">~ {t.estimateMin} min</span>}
            </label>
          </li>
        ))}
      </ul>
      <p id="plan-help" className="sr-only">
        Press Alt with the up or down arrow on a task to reorder it.
      </p>
    </section>
  );
}
