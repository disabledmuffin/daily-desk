"use client";

import type { KeyboardEvent } from "react";

export type Range = "7d" | "30d";
export const RANGES: { id: Range; label: string; days: number }[] = [
  { id: "7d", label: "Next 7 days", days: 7 },
  { id: "30d", label: "Next 30 days", days: 30 },
];

export function RangeTabs({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  function onKey(e: KeyboardEvent) {
    const i = RANGES.findIndex((r) => r.id === value);
    const n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (n === null) return;
    e.preventDefault();
    const next = RANGES[(n + RANGES.length) % RANGES.length].id;
    onChange(next);
    requestAnimationFrame(() => document.getElementById(`tab-${next}`)?.focus());
  }
  return (
    <div role="tablist" aria-label="Range" onKeyDown={onKey} className="flex gap-1 border-b border-line pb-3 md:gap-3">
      {RANGES.map((r) => {
        const active = r.id === value;
        return (
          <button
            key={r.id}
            id={`tab-${r.id}`}
            role="tab"
            type="button"
            aria-selected={active}
            aria-controls="range-panel"
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(r.id)}
            className={`min-h-[44px] shrink-0 rounded-xl px-4 text-[17px] whitespace-nowrap md:px-6 md:text-[19px] ${
              active ? "bg-primary font-semibold text-primary-contrast" : "text-ink hover:bg-primary-soft"
            }`}
          >
            {r.label}
          </button>
        );
      })}
    </div>
  );
}
