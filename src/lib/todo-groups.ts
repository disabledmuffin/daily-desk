// To-do groups and subgroups live in Daily Desk. Older data only has Google
// Tasks list names; a name like "Home / Garage" is read as a subgroup of Home.
import type { RemoteSnapshot } from "./backend/types";
import type { Todo, TodoGroupNode } from "./types";

export function splitGroup(name: string): { top: string; sub: string | null } {
  const i = name.indexOf("/");
  if (i < 0) return { top: name.trim(), sub: null };
  return { top: name.slice(0, i).trim(), sub: name.slice(i + 1).trim() || null };
}

/** Groups to show: saved ones, plus any list or to-do group not saved yet. */
export function groupNodes(data: Pick<RemoteSnapshot, "groups" | "todoGroups" | "todos">): TodoGroupNode[] {
  const out: TodoGroupNode[] = [...(data.groups ?? [])];
  const has = (id: string) => out.some((g) => g.id === id);
  for (const name of [...data.todoGroups, ...data.todos.map((t) => t.group)]) {
    if (!name || has(name)) continue;
    const { top, sub } = splitGroup(name);
    if (sub && !data.groups) {
      if (!has(top)) out.push({ id: top, name: top });
      out.push({ id: name, name: sub, parentId: top });
    } else {
      out.push({ id: name, name });
    }
  }
  return out;
}

/** "Home › Garage" */
export function groupLabel(nodes: TodoGroupNode[], id: string): string {
  const g = nodes.find((x) => x.id === id);
  if (!g) return id;
  const p = g.parentId ? nodes.find((x) => x.id === g.parentId) : undefined;
  return p ? `${p.name} › ${g.name}` : g.name;
}

export type GroupBranch = { node: TodoGroupNode; todos: Todo[]; subs: { node: TodoGroupNode; todos: Todo[] }[]; count: number };

/** Top groups in order, each with its subgroups and top-level to-dos (subtasks hang off their parent). */
export function groupBranches(nodes: TodoGroupNode[], todos: Todo[]): GroupBranch[] {
  const ids = new Set(todos.map((t) => t.id));
  const topLevel = todos.filter((t) => !t.parentId || !ids.has(t.parentId));
  const tops = nodes.filter((n) => !n.parentId || !nodes.some((p) => p.id === n.parentId));
  return tops.map((node) => {
    const subs = nodes.filter((n) => n.parentId === node.id).map((sub) => ({ node: sub, todos: topLevel.filter((t) => t.group === sub.id) }));
    const own = topLevel.filter((t) => t.group === node.id);
    return { node, todos: own, subs, count: own.length + subs.reduce((n, s) => n + s.todos.length, 0) };
  });
}

/** Subtasks of a to-do. */
export const subtasksOf = (todos: Todo[], id: string) => todos.filter((t) => t.parentId === id);
