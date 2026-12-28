"use client";

import { Check, RefreshCw, Sparkle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { parseTodo, type ParsedTodo } from "@/lib/parse-todo";
import { groupTree, splitGroup } from "@/lib/todo-groups";
import type { Todo } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { Button, Card, Chip, EmptyState, PageHeader, SectionTitle, Segmented, daysFromToday, relativeDue, shortDate } from "@/components/ui/kit";

type View = "group" | "due";

export function TodosView() {
  const ws = useWorkspace();
  const [view, setView] = useState<View>("group");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ParsedTodo | null>(null);
  const [showDone, setShowDone] = useState(false);
  if (!ws.hydrated) return null;
  const TODO_GROUPS = ws.data.todoGroups;

  const open = ws.data.todos.filter((t) => !t.done);
  const done = ws.data.todos.filter((t) => t.done);

  function submit(e: FormEvent) {
    e.preventDefault();
    setPreview(parseTodo(text, new Date(), TODO_GROUPS));
  }
  function save() {
    if (!preview) return;
    ws.addTodo(preview);
    setPreview(null);
    setText("");
  }

  const dueBuckets: { label: string; items: Todo[] }[] = [
    { label: "Overdue", items: open.filter((t) => t.due && daysFromToday(t.due) < 0) },
    { label: "Today", items: open.filter((t) => t.due && daysFromToday(t.due) === 0) },
    { label: "Next 7 days", items: open.filter((t) => t.due && daysFromToday(t.due) > 0 && daysFromToday(t.due) <= 7) },
    { label: "Later", items: open.filter((t) => t.due && daysFromToday(t.due) > 7) },
    { label: "No date", items: open.filter((t) => !t.due) },
  ].filter((b) => b.items.length);
  dueBuckets.forEach((b) => b.items.sort((a, z) => (a.due ?? "").localeCompare(z.due ?? "")));

  const sections = view === "group" ? [] : dueBuckets;
  const tree = groupTree([...TODO_GROUPS, ...open.map((t) => t.group)])
    .map(({ top, subs }) => {
      const mine = open.filter((t) => splitGroup(t.group).top === top);
      return {
        top,
        count: mine.length,
        loose: mine.filter((t) => !splitGroup(t.group).sub),
        subs: subs.map((sub) => ({ sub, items: mine.filter((t) => splitGroup(t.group).sub === sub) })).filter((x) => x.items.length),
      };
    })
    .filter((g) => g.count);

  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader
        title="To-dos"
        sub={
          <span className="inline-flex flex-wrap items-center gap-2">
            {open.length} open
            <Chip tone="green">
              <RefreshCw size={12} className="mr-1" aria-hidden="true" /> Two-way sync with Google Tasks{ws.backend.kind === "demo" ? " (demo)" : ""}
            </Chip>
          </span>
        }
        right={<Segmented<View> label="Group by" value={view} onChange={setView} options={[{ id: "group", label: "By group" }, { id: "due", label: "By date" }]} />}
      />

      <form onSubmit={submit} className="flex items-center gap-2 rounded-2xl border border-line bg-surface py-2 pr-2 pl-4 focus-within:border-primary">
        <Sparkle size={20} className="shrink-0 text-primary" aria-hidden="true" />
        <label htmlFor="todo-input" className="sr-only">
          Add a to-do in your own words
        </label>
        <input
          id="todo-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add a to-do, like “call Grandpa Sunday”"
          autoComplete="off"
          className="min-h-[44px] min-w-0 flex-1 bg-transparent text-[16px] placeholder:text-muted focus:outline-none"
        />
        <Button type="submit" variant="primary" disabled={!text.trim()}>
          Add
        </Button>
      </form>

      {preview && (
        <Card className="mt-3 p-4">
          <p className="text-[14px] text-muted">Check this before it’s saved (it also appears in Google Tasks):</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <label className="text-[14px] text-muted">
              To-do
              <input value={preview.title} onChange={(e) => setPreview({ ...preview, title: e.target.value })} className="mt-1 block min-h-[44px] w-full rounded-lg border border-line bg-bg px-3 text-[16px] text-ink" />
            </label>
            <label className="text-[14px] text-muted">
              Group
              <select value={preview.group} onChange={(e) => setPreview({ ...preview, group: e.target.value })} className="mt-1 block min-h-[44px] w-full rounded-lg border border-line bg-bg px-3 text-[16px] text-ink">
                {TODO_GROUPS.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            <label className="text-[14px] text-muted">
              Due
              <input type="date" value={preview.due ?? ""} onChange={(e) => setPreview({ ...preview, due: e.target.value || undefined })} className="mt-1 block min-h-[44px] w-full rounded-lg border border-line bg-bg px-3 text-[16px] text-ink" />
            </label>
          </div>
          <div className="mt-3 flex gap-2">
            <Button variant="primary" size="sm" onClick={save} disabled={!preview.title.trim()}>
              <Check size={16} aria-hidden="true" /> Save to-do
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>
              Cancel
            </Button>
          </div>
        </Card>
      )}

      <div className="mt-8 space-y-8">
        {(view === "group" ? tree.length : sections.length) === 0 && <EmptyState>All done. Nice work.</EmptyState>}
        {view === "group" &&
          tree.map((g) => (
            <section key={g.top}>
              <SectionTitle count={g.count}>{g.top}</SectionTitle>
              <div className="space-y-4">
                {g.subs.map(({ sub, items }) => (
                  <div key={sub}>
                    <h3 className="mb-1.5 ml-1 text-[13px] font-semibold tracking-wide text-muted uppercase">{sub}</h3>
                    <TodoList items={items} showGroup={false} onToggle={ws.toggleTodo} />
                  </div>
                ))}
                {g.loose.length > 0 && (
                  <div>
                    {g.subs.length > 0 && <h3 className="mb-1.5 ml-1 text-[13px] font-semibold tracking-wide text-muted uppercase">Other</h3>}
                    <TodoList items={g.loose} showGroup={false} onToggle={ws.toggleTodo} />
                  </div>
                )}
              </div>
            </section>
          ))}
        {sections.map((s) => (
          <section key={s.label}>
            <SectionTitle count={s.items.length}>{s.label}</SectionTitle>
            <TodoList items={s.items} showGroup={view === "due"} onToggle={ws.toggleTodo} />
          </section>
        ))}
        {done.length > 0 && (
          <section>
            <button type="button" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone} className="min-h-[44px] text-[16px] font-semibold text-muted hover:text-ink">
              {showDone ? "Hide" : "Show"} done ({done.length})
            </button>
            {showDone && <TodoList items={done} showGroup onToggle={ws.toggleTodo} />}
          </section>
        )}
      </div>
      <p className="mt-8 text-[14px] text-muted">Groups are your Google Tasks lists. To make a subgroup, name a list with a slash, like “Home / Garage”.</p>
    </div>
  );
}

function TodoList({ items, showGroup, onToggle }: { items: Todo[]; showGroup: boolean; onToggle: (id: string) => void }) {
  return (
    <Card>
      <ul>
        {items.map((t) => {
          const overdue = t.due && !t.done && daysFromToday(t.due) < 0;
          return (
            <li key={t.id} className="border-line not-last:border-b">
              <label className="flex min-h-[56px] cursor-pointer items-center gap-4 px-4 py-2.5">
                <input type="checkbox" checked={t.done} onChange={() => onToggle(t.id)} className="peer sr-only" />
                <span
                  aria-hidden="true"
                  className={`grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border-[1.5px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus-ring)] ${
                    t.done ? "border-primary bg-primary text-primary-contrast" : "border-muted/60"
                  }`}
                >
                  {t.done && <Check size={14} strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[16px] font-medium ${t.done ? "text-muted line-through" : ""}`}>{t.title}</span>
                  {(t.source || showGroup) && (
                    <span className="block truncate text-[13px] text-muted">{[showGroup ? t.group.replace(/\s*\/\s*/, " › ") : null, t.source].filter(Boolean).join(" · ")}</span>
                  )}
                </span>
                {t.due && !t.done && (
                  <span title={shortDate(t.due)}>
                    <Chip tone={overdue ? "warn" : "muted"}>{relativeDue(t.due)}</Chip>
                  </span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
