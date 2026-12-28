"use client";

import { Check, ChevronRight, CornerDownRight, FolderPlus, MoreHorizontal, Pencil, Plus, RefreshCw, Sparkle, Trash2, X } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { parseTodo, type ParsedTodo } from "@/lib/parse-todo";
import { groupBranches, groupLabel, groupNodes, subtasksOf } from "@/lib/todo-groups";
import type { Todo, TodoGroupNode } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { Button, Card, Chip, EmptyState, PageHeader, SectionTitle, Segmented, daysFromToday, relativeDue, shortDate } from "@/components/ui/kit";

type View = "group" | "due";

const field = "block min-h-[44px] w-full rounded-lg border border-line bg-bg px-3 text-[16px] text-ink";

export function TodosView() {
  const ws = useWorkspace();
  const [view, setView] = useState<View>("group");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ParsedTodo | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [editing, setEditing] = useState(false);
  const [newGroup, setNewGroup] = useState<string | null>(null);
  if (!ws.hydrated) return null;

  const nodes = groupNodes(ws.data);
  const options = groupOptions(nodes);
  const open = ws.data.todos.filter((t) => !t.done);
  const done = ws.data.todos.filter((t) => t.done);
  const ids = new Set(ws.data.todos.map((t) => t.id));
  const isSub = (t: Todo) => !!t.parentId && ids.has(t.parentId);

  function submit(e: FormEvent) {
    e.preventDefault();
    const p = parseTodo(text, new Date(), nodes.map((n) => n.name));
    if (!p) return;
    // The parser matches names; store the matching group's id.
    const g = nodes.find((n) => n.name === p.group) ?? nodes[0];
    setPreview({ ...p, group: g?.id ?? p.group });
  }
  function save() {
    if (!preview) return;
    ws.addTodo(preview);
    setPreview(null);
    setText("");
  }

  const top = open.filter((t) => !isSub(t));
  const dueBuckets: { label: string; items: Todo[] }[] = [
    { label: "Overdue", items: top.filter((t) => t.due && daysFromToday(t.due) < 0) },
    { label: "Today", items: top.filter((t) => t.due && daysFromToday(t.due) === 0) },
    { label: "Next 7 days", items: top.filter((t) => t.due && daysFromToday(t.due) > 0 && daysFromToday(t.due) <= 7) },
    { label: "Later", items: top.filter((t) => t.due && daysFromToday(t.due) > 7) },
    { label: "No date", items: top.filter((t) => !t.due) },
  ].filter((b) => b.items.length);
  dueBuckets.forEach((b) => b.items.sort((a, z) => (a.due ?? "").localeCompare(z.due ?? "")));
  const branches = groupBranches(nodes, open);
  const list = (items: Todo[], showGroup: boolean) => <TodoList items={items} all={ws.data.todos} showGroup={showGroup} nodes={nodes} options={options} />;

  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader
        title="To-dos"
        sub={
          <span className="inline-flex flex-wrap items-center gap-2">
            {top.length} open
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
              <input value={preview.title} onChange={(e) => setPreview({ ...preview, title: e.target.value })} className={`mt-1 ${field}`} />
            </label>
            <label className="text-[14px] text-muted">
              Group
              <GroupSelect value={preview.group} options={options} onChange={(group) => setPreview({ ...preview, group })} />
            </label>
            <label className="text-[14px] text-muted">
              Due
              <input type="date" value={preview.due ?? ""} onChange={(e) => setPreview({ ...preview, due: e.target.value || undefined })} className={`mt-1 ${field}`} />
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

      {view === "group" && (
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {newGroup === null ? (
            <Button size="sm" onClick={() => setNewGroup("")}>
              <FolderPlus size={16} aria-hidden="true" /> New group
            </Button>
          ) : (
            <NameForm
              label="New group name"
              initial=""
              submitLabel="Add group"
              onSubmit={(name) => {
                ws.addGroup(name);
                setNewGroup(null);
              }}
              onCancel={() => setNewGroup(null)}
            />
          )}
          <Button size="sm" variant={editing ? "primary" : "ghost"} onClick={() => setEditing((v) => !v)} aria-pressed={editing}>
            <Pencil size={16} aria-hidden="true" /> {editing ? "Done editing" : "Edit groups"}
          </Button>
        </div>
      )}

      <div className="mt-6 space-y-8">
        {view === "group" ? (
          <>
            {branches.length === 0 && <EmptyState>No groups yet. Add one to get started.</EmptyState>}
            {branches.map((b) => (
              <section key={b.node.id}>
                <GroupHeading node={b.node} count={b.count} editing={editing} empty={b.todos.length === 0 && b.subs.length === 0} level={0} />
                <div className="space-y-4">
                  {b.subs.map((s) => (
                    <div key={s.node.id}>
                      <GroupHeading node={s.node} count={s.todos.length} editing={editing} empty={s.todos.length === 0} level={1} />
                      {s.todos.length > 0 ? list(s.todos, false) : <p className="ml-1 text-[14px] text-muted">Nothing here yet.</p>}
                    </div>
                  ))}
                  {b.todos.length > 0 && (
                    <div>
                      {b.subs.length > 0 && <h3 className="mb-1.5 ml-1 text-[13px] font-semibold tracking-wide text-muted uppercase">Other</h3>}
                      {list(b.todos, false)}
                    </div>
                  )}
                  {b.count === 0 && b.subs.length === 0 && <p className="ml-1 text-[14px] text-muted">Nothing here yet.</p>}
                </div>
              </section>
            ))}
          </>
        ) : (
          <>
            {dueBuckets.length === 0 && <EmptyState>All done. Nice work.</EmptyState>}
            {dueBuckets.map((s) => (
              <section key={s.label}>
                <SectionTitle count={s.items.length}>{s.label}</SectionTitle>
                {list(s.items, true)}
              </section>
            ))}
          </>
        )}
        {done.length > 0 && (
          <section>
            <button type="button" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone} className="min-h-[44px] text-[16px] font-semibold text-muted hover:text-ink">
              {showDone ? "Hide" : "Show"} done ({done.length})
            </button>
            {showDone && <TodoList items={done} all={[]} showGroup nodes={nodes} options={options} />}
          </section>
        )}
      </div>
    </div>
  );
}

type Option = { id: string; label: string };

/** Groups in tree order, subgroups indented under their group. */
function groupOptions(nodes: TodoGroupNode[]): Option[] {
  const out: Option[] = [];
  for (const n of nodes.filter((x) => !x.parentId || !nodes.some((p) => p.id === x.parentId))) {
    out.push({ id: n.id, label: n.name });
    for (const s of nodes.filter((x) => x.parentId === n.id)) out.push({ id: s.id, label: `${n.name} › ${s.name}` });
  }
  return out;
}

function GroupSelect({ value, options, onChange, label }: { value: string; options: Option[]; onChange: (id: string) => void; label?: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className={`mt-1 ${field}`}>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function NameForm({ label, initial, submitLabel, onSubmit, onCancel }: { label: string; initial: string; submitLabel: string; onSubmit: (v: string) => void; onCancel: () => void }) {
  const [v, setV] = useState(initial);
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!v.trim()) return;
        onSubmit(v.trim());
        setV(""); // stays open for the next one where the form isn't closed
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel();
      }}
    >
      <input autoFocus aria-label={label} placeholder={label} value={v} onChange={(e) => setV(e.target.value)} className="min-h-[40px] rounded-lg border border-line bg-surface px-3 text-[15px]" />
      <Button type="submit" size="sm" variant="primary" disabled={!v.trim()}>
        {submitLabel}
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={onCancel} aria-label="Cancel">
        <X size={16} aria-hidden="true" />
      </Button>
    </form>
  );
}

function GroupHeading({ node, count, editing, empty, level }: { node: TodoGroupNode; count: number; editing: boolean; empty: boolean; level: 0 | 1 }) {
  const ws = useWorkspace();
  const [mode, setMode] = useState<"rename" | "sub" | null>(null);
  const title: ReactNode =
    level === 0 ? (
      <SectionTitle count={count}>{node.name}</SectionTitle>
    ) : (
      <h3 className="mb-1.5 ml-1 text-[13px] font-semibold tracking-wide text-muted uppercase">
        {node.name} <span className="font-normal normal-case">{count || ""}</span>
      </h3>
    );
  if (!editing) return title;
  return (
    <div className={level === 0 ? "mb-3" : "mb-1.5"}>
      {mode === "rename" ? (
        <NameForm label="Group name" initial={node.name} submitLabel="Rename" onSubmit={(n) => (ws.renameGroup(node.id, n), setMode(null))} onCancel={() => setMode(null)} />
      ) : (
        <div className="flex flex-wrap items-center gap-1 [&>h2]:mb-0 [&>h3]:mb-0">
          {title}
          <Button size="sm" variant="ghost" onClick={() => setMode("rename")}>
            <Pencil size={14} aria-hidden="true" /> Rename
          </Button>
          {level === 0 && (
            <Button size="sm" variant="ghost" onClick={() => setMode("sub")}>
              <Plus size={14} aria-hidden="true" /> Subgroup
            </Button>
          )}
          {empty && (
            <Button size="sm" variant="ghost" onClick={() => ws.deleteGroup(node.id)} aria-label={`Remove group ${node.name}`}>
              <Trash2 size={14} aria-hidden="true" /> Remove
            </Button>
          )}
        </div>
      )}
      {mode === "sub" && (
        <div className="mt-2">
          <NameForm label="Subgroup name" initial="" submitLabel="Add subgroup" onSubmit={(n) => (ws.addGroup(n, node.id), setMode(null))} onCancel={() => setMode(null)} />
        </div>
      )}
    </div>
  );
}

function TodoList({ items, all, showGroup, nodes, options }: { items: Todo[]; all: Todo[]; showGroup: boolean; nodes: TodoGroupNode[]; options: Option[] }) {
  return (
    <Card>
      <ul>
        {items.map((t) => (
          <TodoRow key={t.id} t={t} subs={subtasksOf(all, t.id).filter((s) => !s.done)} showGroup={showGroup} nodes={nodes} options={options} />
        ))}
      </ul>
    </Card>
  );
}

function TodoRow({ t, subs, showGroup, nodes, options }: { t: Todo; subs: Todo[]; showGroup: boolean; nodes: TodoGroupNode[]; options: Option[] }) {
  const ws = useWorkspace();
  const [menu, setMenu] = useState(false);
  const [adding, setAdding] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const meta = [showGroup ? groupLabel(nodes, t.group) : null, t.source].filter(Boolean).join(" · ");
  return (
    <li className="border-line not-last:border-b">
      <div className="flex items-center gap-1 pr-2">
        <Check1 t={t} meta={meta} />
        {subs.length > 0 && (
          <button type="button" onClick={() => setCollapsed((v) => !v)} aria-expanded={!collapsed} aria-label={`${collapsed ? "Show" : "Hide"} subtasks of ${t.title}`} className="grid min-h-[40px] min-w-[40px] place-items-center rounded-lg text-[13px] text-muted hover:text-ink">
            <span className="inline-flex items-center">
              {subs.length}
              <ChevronRight size={14} className={collapsed ? "" : "rotate-90"} aria-hidden="true" />
            </span>
          </button>
        )}
        {!t.done && (
          <button type="button" onClick={() => setMenu((v) => !v)} aria-expanded={menu} aria-label={`More for ${t.title}`} className="grid min-h-[40px] min-w-[40px] place-items-center rounded-lg text-muted hover:text-ink">
            <MoreHorizontal size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {menu && (
        <div className="flex flex-wrap items-end gap-3 border-t border-line bg-bg/60 px-4 py-3">
          {!t.parentId && (
            <label className="text-[14px] text-muted">
              Move to
              <GroupSelect value={t.group} options={options} onChange={(g) => (ws.moveTodo(t.id, g), setMenu(false))} label={`Move ${t.title} to`} />
            </label>
          )}
          {t.parentId ? (
            <Button size="sm" onClick={() => (ws.moveTodo(t.id, t.group), setMenu(false))}>
              Make it a to-do of its own
            </Button>
          ) : (
            <Button size="sm" onClick={() => (setAdding(true), setMenu(false), setCollapsed(false))}>
              <CornerDownRight size={16} aria-hidden="true" /> Add subtask
            </Button>
          )}
        </div>
      )}
      {(subs.length > 0 || adding) && !collapsed && (
        <ul className="ml-10 border-l border-line pb-1">
          {subs.map((s) => (
            <SubRow key={s.id} s={s} />
          ))}
          {adding && (
            <li className="px-3 py-2">
              <NameForm label="Subtask" initial="" submitLabel="Add" onSubmit={(v) => ws.addSubtask(t.id, v)} onCancel={() => setAdding(false)} />
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

function SubRow({ s }: { s: Todo }) {
  const ws = useWorkspace();
  return (
    <li className="flex items-center pr-2">
      <Check1 t={s} meta="" small />
      <button type="button" onClick={() => ws.moveTodo(s.id, s.group)} className="min-h-[40px] px-2 text-[13px] text-muted hover:text-ink" aria-label={`Make “${s.title}” a to-do of its own`}>
        Unnest
      </button>
    </li>
  );
}

function Check1({ t, meta, small = false }: { t: Todo; meta: string; small?: boolean }) {
  const ws = useWorkspace();
  const overdue = t.due && !t.done && daysFromToday(t.due) < 0;
  return (
    <label className={`flex min-w-0 flex-1 cursor-pointer items-center gap-4 px-4 ${small ? "min-h-[44px] py-1.5" : "min-h-[56px] py-2.5"}`}>
      <input type="checkbox" checked={t.done} onChange={() => ws.toggleTodo(t.id)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={`grid shrink-0 place-items-center rounded-full border-[1.5px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus-ring)] ${small ? "h-[18px] w-[18px]" : "h-[22px] w-[22px]"} ${
          t.done ? "border-primary bg-primary text-primary-contrast" : "border-muted/60"
        }`}
      >
        {t.done && <Check size={small ? 12 : 14} strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block font-medium ${small ? "text-[15px]" : "text-[16px]"} ${t.done ? "text-muted line-through" : ""}`}>{t.title}</span>
        {meta && <span className="block truncate text-[13px] text-muted">{meta}</span>}
      </span>
      {t.due && !t.done && (
        <span title={shortDate(t.due)}>
          <Chip tone={overdue ? "warn" : "muted"}>{relativeDue(t.due)}</Chip>
        </span>
      )}
    </label>
  );
}
