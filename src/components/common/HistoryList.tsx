"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { useWorkspace, type HistoryType } from "@/lib/workspace";
import { Card, EmptyState } from "@/components/ui/kit";

const TYPES: { id: "all" | HistoryType; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "inbox", label: "Inbox" },
  { id: "draft", label: "Drafts" },
  { id: "calendar", label: "Calendar" },
  { id: "todo", label: "To-dos" },
  { id: "task", label: "Plan today" },
  { id: "waiting", label: "Waiting" },
  { id: "assistant", label: "Assistant" },
  { id: "settings", label: "Settings" },
];

export function HistoryList() {
  const { history, hydrated } = useWorkspace();
  const [type, setType] = useState<"all" | HistoryType>("all");
  const [q, setQ] = useState("");
  if (!hydrated) return null;

  const shown = history.filter((h) => (type === "all" || h.type === type) && h.text.toLowerCase().includes(q.trim().toLowerCase()));
  const byDay = new Map<string, typeof shown>();
  for (const h of shown) {
    const k = new Date(h.at).toDateString();
    byDay.set(k, [...(byDay.get(k) ?? []), h]);
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3 focus-within:border-primary sm:max-w-xs">
          <Search size={18} className="text-muted" aria-hidden="true" />
          <span className="sr-only">Search history</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="min-w-0 flex-1 bg-transparent text-[16px] focus:outline-none" />
        </label>
        <label className="text-[15px]">
          <span className="sr-only">Type</span>
          <select value={type} onChange={(e) => setType(e.target.value as typeof type)} className="min-h-[44px] rounded-xl border border-line bg-surface px-3 text-[16px]">
            {TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {shown.length === 0 ? (
        <div className="mt-6">
          <EmptyState>{history.length === 0 ? "Nothing yet. What you and the assistant do shows up here." : "No matches."}</EmptyState>
        </div>
      ) : (
        [...byDay].map(([day, entries]) => (
          <section key={day} className="mt-6">
            <h2 className="mb-2 text-[15px] font-semibold text-muted">{new Date(day).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</h2>
            <Card>
              <ol>
                {entries.map((h) => (
                  <li key={h.id} className="flex gap-4 border-line px-4 py-3 not-last:border-b">
                    <time dateTime={h.at} className="w-14 shrink-0 text-[14px] text-muted tabular-nums">
                      {new Date(h.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false })}
                    </time>
                    <span className="min-w-0">
                      {h.text}
                      <span className="block text-[13px] text-muted">{TYPES.find((t) => t.id === h.type)?.label}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </Card>
          </section>
        ))
      )}
    </div>
  );
}
