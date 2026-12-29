"use client";

// The app's single source of state. Screens read from here; here talks to the
// active backend (demo now, Apps Script later; see lib/backend). Local state
// is cached in localStorage so the app opens instantly and works offline.
import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { appsScriptBackend } from "./backend/apps-script";
import { demoBackend } from "./backend/demo";
import type { Backend, RemoteSnapshot, WaitingFinding, WriteOp } from "./backend/types";
import { findConflicts } from "./conflicts";
import { groupLabel, groupNodes } from "./todo-groups";
import { DEMO_FAMILY } from "./demo-data";
import { custodyOf, custodyOn as custodyOnDay, kidOf as kidOfEvent, type Custody, type KidMatch } from "./family";
import { isoDate, startOfDay } from "./time";
import type { Conflict, DataSource, Family, InboxItem, InboxStatus, Meeting, NavCounts, Settings, Todo, WaitingItem } from "./types";

export type HistoryType = "task" | "todo" | "inbox" | "draft" | "calendar" | "waiting" | "assistant" | "settings";
export type HistoryEntry = { id: string; at: string; type: HistoryType; text: string };

type Snapshot = {
  day: string;
  data: RemoteSnapshot;
  history: HistoryEntry[];
  settings: Settings;
  syncError?: string;
  syncing?: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  theme: "light",
  dataSource: { kind: "demo" },
  defaultRange: "7d",
  calendars: {},
  automation: "prepare",
};

/** Colours for the demo calendars; real calendars use their Google colour. */
const CAL_COLOR: Record<string, string> = {
  Personal: "var(--cal-personal)",
  Family: "var(--cal-family)",
  Work: "var(--cal-work)",
};

const KEY = "daily-desk:v3";
const todayKey = () => new Date().toDateString();

/** The backend for the chosen data source. */
let cachedBackend: { key: string; backend: Backend } | null = null;
function backendFor(settings: Settings): Backend {
  const ds = settings.dataSource;
  if (ds.kind !== "apps-script") return demoBackend;
  const key = ds.url + "|" + ds.key;
  if (cachedBackend?.key !== key) cachedBackend = { key, backend: appsScriptBackend(ds) };
  return cachedBackend.backend;
}

const fresh = (settings: Settings = DEFAULT_SETTINGS): Snapshot => ({
  day: todayKey(),
  data: backendFor(settings).initial(new Date()),
  history: [],
  settings,
});

// --- tiny localStorage-backed store -------------------------------------------
let snap: Snapshot | null = null;
let SERVER: Snapshot | null = null;
const listeners = new Set<() => void>();

function read(): Snapshot {
  if (snap) return snap;
  let s: Snapshot | null = null;
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null") as Snapshot | null;
    if (p?.data) {
      const settings = { ...DEFAULT_SETTINGS, ...p.settings };
      s = { ...p, settings, syncing: false };
      if (p.day !== todayKey()) {
        // New day: the demo re-seeds its dates; a live backend refreshes on sync.
        const seeded = backendFor(settings).initial(new Date());
        s = { ...s, day: todayKey(), data: settings.dataSource.kind === "demo" ? { ...seeded, todos: p.data.todos, waiting: p.data.waiting, inboxStatus: p.data.inboxStatus } : p.data };
      }
    }
  } catch {
    /* ignore corrupt storage */
  }
  return (snap = s ?? fresh());
}

function write(update: (s: Snapshot) => Snapshot) {
  snap = update(read());
  try {
    localStorage.setItem(KEY, JSON.stringify(snap));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      snap = null;
      cb();
    }
  };
  window.addEventListener("storage", onStorage); // keep other tabs in sync
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

const serverSnapshot = () => (SERVER ??= { day: "", data: { ...demoBackend.initial(new Date(0)), meetings: [], inbox: [], todos: [], waiting: [] }, history: [], settings: DEFAULT_SETTINGS });
// -------------------------------------------------------------------------------

const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2));

type Actions = {
  log: (type: HistoryType, text: string) => void;
  toggleTask: (id: string) => void;
  moveTask: (id: string, toIndex: number) => void;
  setInboxStatus: (id: string, status: InboxStatus, note: string, type?: HistoryType) => void;
  saveDraft: (messageId: string, body: string, note: string) => void;
  /** Move an email's conversation to Gmail Trash. */
  deleteEmail: (m: Pick<InboxItem, "id" | "subject" | "threadId">) => void;
  /** Save the email's receipt (or a PDF of it) to the receipts folder. Returns what was saved. */
  saveReceipt: (m: Pick<InboxItem, "id" | "subject">) => Promise<string[]>;
  addEvent: (m: Meeting) => void;
  addTodo: (t: Omit<Todo, "id" | "done" | "syncedAt">) => void;
  toggleTodo: (id: string) => void;
  /** Move a to-do (and its subtasks) to another group or subgroup. */
  moveTodo: (id: string, group: string) => void;
  addSubtask: (parentId: string, title: string) => void;
  addGroup: (name: string, parentId?: string) => void;
  renameGroup: (id: string, name: string) => void;
  /** Only for an empty group with no subgroups. */
  deleteGroup: (id: string) => void;
  addWaiting: (w: Omit<WaitingItem, "id" | "status">) => void;
  updateWaiting: (id: string, patch: Partial<WaitingItem>, note: string) => void;
  checkWaiting: (item: WaitingItem) => Promise<WaitingFinding>;
  updateSettings: (patch: Partial<Settings>, note: string) => void;
  /** Switch data source (connect link or back to demo) and sync. */
  setDataSource: (ds: DataSource, note: string) => void;
  syncNow: () => Promise<void>;
  /** Background sync: may get the script's cached copy (up to 15 minutes old). */
  autoSync: () => Promise<void>;
  resetDemo: () => void;
};

type WorkspaceState = Snapshot &
  Actions & {
    backend: { kind: Backend["kind"]; label: string };
    meetings: Meeting[]; // filtered by visible calendars
    conflicts: Conflict[];
    counts: NavCounts;
    isAway: (d: Date) => boolean;
    calendarVisible: (name: string) => boolean;
    calendarColor: (name: string) => string;
    family: Family | undefined; // demo family in the demo, yours from Settings otherwise
    custodyOn: (d: Date) => Custody | null;
    kidOf: (m: Meeting) => KidMatch | null;
    syncing: boolean;
    hydrated: boolean;
  };

const Ctx = createContext<WorkspaceState | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const s = useSyncExternalStore(subscribe, read, serverSnapshot);
  const hydrated = s !== SERVER;
  const backend = backendFor(s.settings);

  useEffect(() => {
    document.documentElement.dataset.theme = s.settings.theme;
  }, [s.settings.theme]);

  const actions = useMemo<Actions>(() => {
    let inflight: Promise<void> | null = null;
    let forced: Promise<void> | null = null;
    const sync = (force = false): Promise<void> =>
      (inflight ??= (async () => {
        const backend = backendFor(read().settings);
        if (backend.kind !== "demo") write((x) => ({ ...x, syncing: true }));
        try {
          const fresh = await backend.sync(new Date(), force);
          if (backendFor(read().settings) !== backend) return; // switched mid-sync
          write((x) => ({ ...x, data: fresh ?? { ...x.data, syncedAt: new Date().toISOString() }, syncError: undefined, syncing: false }));
        } catch (e) {
          write((x) => ({ ...x, syncError: e instanceof Error ? e.message : String(e), syncing: false }));
        } finally {
          inflight = null;
        }
      })());
    const push = (op: WriteOp) => {
      const backend = backendFor(read().settings);
      backend
        .apply(op)
        .then(() => {
          // New Google Tasks get their real ids on the next sync.
          if (op.type === "addTodo" && backend.kind === "apps-script") void sync();
        })
        .catch((e: unknown) => write((x) => ({ ...x, syncError: e instanceof Error ? e.message : String(e) })));
    };
    const log = (type: HistoryType, text: string) => write((x) => ({ ...x, history: [{ id: uid(), at: new Date().toISOString(), type, text }, ...x.history].slice(0, 500) }));
    const data = (fn: (d: RemoteSnapshot) => RemoteSnapshot) => write((x) => ({ ...x, data: fn(x.data) }));

    return {
      log,
      toggleTask: (id) => {
        const t = read().data.plan.find((x) => x.id === id);
        if (!t) return;
        log("task", `${t.done ? "Reopened" : "Completed"} “${t.title}”`);
        // Plan items made from to-dos share their id: tick both, and Google Tasks.
        const linked = read().data.todos.some((x) => x.id === id);
        data((d) => ({ ...d, plan: d.plan.map((p) => (p.id === id ? { ...p, done: !p.done } : p)), todos: d.todos.map((x) => (x.id === id ? { ...x, done: !t.done } : x)) }));
        if (linked) push({ type: "updateTodo", id, patch: { done: !t.done } });
      },
      moveTask: (id, toIndex) =>
        data((d) => {
          const from = d.plan.findIndex((p) => p.id === id);
          const to = Math.max(0, Math.min(d.plan.length - 1, toIndex));
          if (from < 0 || to === from) return d;
          const next = [...d.plan];
          const [item] = next.splice(from, 1);
          next.splice(to, 0, item);
          return { ...d, plan: next };
        }),
      setInboxStatus: (id, status, note, type = "inbox") => {
        data((d) => ({ ...d, inboxStatus: { ...d.inboxStatus, [id]: status } }));
        push({ type: "setInboxStatus", messageId: id, status });
        log(type, note);
      },
      deleteEmail: (m) => {
        data((d) => ({ ...d, inboxStatus: { ...d.inboxStatus, [m.id]: "deleted" } }));
        push({ type: "trashEmail", messageId: m.id, threadId: m.threadId });
        log("inbox", `Deleted “${m.subject}” (moved to Gmail Trash)`);
      },
      saveReceipt: async (m) => {
        const done = read().data.receipts?.[m.id];
        if (done) return done;
        const r = await backendFor(read().settings).saveReceipt(m.id);
        data((d) => ({ ...d, receipts: { ...d.receipts, [m.id]: r.files } }));
        if (!r.already) log("inbox", `Saved ${r.files.join(", ")} to receipts from “${m.subject}”`);
        return r.files;
      },
      saveDraft: (messageId, body, note) => {
        push({ type: "saveDraft", messageId, body });
        log("draft", note);
      },
      addEvent: (m) => {
        data((d) => ({ ...d, meetings: [...d.meetings.filter((e) => e.id !== m.id), m] }));
        push({ type: "addEvent", event: m });
      },
      addTodo: (t) => {
        const todo: Todo = { ...t, id: uid(), done: false, syncedAt: new Date().toISOString() };
        data((d) => ({ ...d, todos: [todo, ...d.todos] }));
        push({ type: "addTodo", todo });
        log("todo", `Added to-do “${t.title}” to ${groupLabel(groupNodes(read().data), t.group)}`);
      },
      toggleTodo: (id) => {
        const t = read().data.todos.find((x) => x.id === id);
        if (!t) return;
        data((d) => ({ ...d, todos: d.todos.map((x) => (x.id === id ? { ...x, done: !x.done } : x)), plan: d.plan.map((p) => (p.id === id ? { ...p, done: !t.done } : p)) }));
        push({ type: "updateTodo", id, patch: { done: !t.done } });
        log("todo", `${t.done ? "Reopened" : "Completed"} to-do “${t.title}”`);
      },
      moveTodo: (id, group) => {
        const t = read().data.todos.find((x) => x.id === id);
        if (!t || (t.group === group && !t.parentId)) return;
        data((d) => ({ ...d, todos: d.todos.map((x) => (x.id === id ? { ...x, group, parentId: undefined } : x.parentId === id ? { ...x, group } : x)) }));
        push({ type: "updateTodo", id, patch: { group, parentId: "" } }); // "" clears it (undefined would be dropped in JSON)
        log("todo", `Moved “${t.title}” to ${groupLabel(groupNodes(read().data), group)}`);
      },
      addSubtask: (parentId, title) => {
        const p = read().data.todos.find((x) => x.id === parentId);
        if (!p || !title.trim()) return;
        const todo: Todo = { id: uid(), title: title.trim(), group: p.group, parentId, done: false, syncedAt: new Date().toISOString() };
        data((d) => ({ ...d, todos: [...d.todos, todo] }));
        push({ type: "addTodo", todo });
        log("todo", `Added subtask “${todo.title}” under “${p.title}”`);
      },
      addGroup: (name, parentId) => {
        const node = { id: `g-${uid()}`, name: name.trim(), ...(parentId ? { parentId } : {}) };
        if (!node.name) return;
        data((d) => ({ ...d, groups: [...groupNodes(d), node] }));
        push({ type: "addGroup", group: node });
        log("todo", parentId ? `Added subgroup “${node.name}” to ${groupLabel(groupNodes(read().data), parentId)}` : `Added group “${node.name}”`);
      },
      renameGroup: (id, name) => {
        const old = groupNodes(read().data).find((g) => g.id === id);
        if (!old || !name.trim() || name.trim() === old.name) return;
        data((d) => ({ ...d, groups: groupNodes(d).map((g) => (g.id === id ? { ...g, name: name.trim() } : g)) }));
        push({ type: "updateGroup", id, patch: { name: name.trim() } });
        log("todo", `Renamed group “${old.name}” to “${name.trim()}”`);
      },
      deleteGroup: (id) => {
        const d0 = read().data;
        const nodes = groupNodes(d0);
        const g = nodes.find((x) => x.id === id);
        if (!g || nodes.some((x) => x.parentId === id) || d0.todos.some((t) => t.group === id && !t.done)) return;
        data((d) => ({ ...d, groups: groupNodes(d).filter((x) => x.id !== id) }));
        push({ type: "deleteGroup", id });
        log("todo", `Removed group “${g.name}”`);
      },
      addWaiting: (w) => {
        const item: WaitingItem = { ...w, id: uid(), status: "waiting" };
        data((d) => ({ ...d, waiting: [item, ...d.waiting] }));
        push({ type: "addWaiting", item });
        log("waiting", `Now waiting on ${w.who}: ${w.what}`);
      },
      updateWaiting: (id, patch, note) => {
        data((d) => ({ ...d, waiting: d.waiting.map((w) => (w.id === id ? { ...w, ...patch } : w)) }));
        push({ type: "updateWaiting", id, patch });
        log("waiting", note);
      },
      checkWaiting: (item) => backendFor(read().settings).checkWaiting(item),
      updateSettings: (patch, note) => {
        write((x) => ({ ...x, settings: { ...x.settings, ...patch } }));
        log("settings", note);
      },
      setDataSource: (ds, note) => {
        const settings = { ...read().settings, dataSource: ds };
        write((x) => ({ ...x, settings, data: backendFor(settings).initial(new Date()), syncError: undefined }));
        log("settings", note);
        void sync();
      },
      // Sync now skips the script's 15-minute cache, waiting out any sync already running.
      autoSync: () => sync(),
      syncNow: () =>
        (forced ??= (async () => {
          try {
            if (inflight) await inflight;
            await sync(true);
          } finally {
            forced = null;
          }
        })()),
      resetDemo: () => {
        try {
          localStorage.removeItem(KEY);
        } catch {
          /* ignore */
        }
        snap = null;
        write(() => fresh());
      },
    };
  }, []);

  // Sync when the app opens and every 15 minutes while it stays open.
  const { autoSync } = actions;
  useEffect(() => {
    if (!hydrated) return;
    void autoSync();
    const t = setInterval(() => void autoSync(), 15 * 60_000);
    return () => clearInterval(t);
  }, [hydrated, autoSync, s.settings.dataSource]);

  const isAway = useCallback((d: Date) => s.data.awayDays.includes(isoDate(d)), [s.data.awayDays]);
  const calendarVisible = useCallback((name: string) => s.settings.calendars[name] !== false, [s.settings.calendars]);
  const calendarColor = useCallback((name: string) => CAL_COLOR[name] ?? s.data.calendarColors?.[name] ?? "var(--primary)", [s.data.calendarColors]);

  const family = s.settings.family ?? (backend.kind === "demo" ? DEMO_FAMILY : undefined);
  const kidOf = useCallback((m: Meeting) => kidOfEvent(m, family), [family]);

  const derived = useMemo(() => {
    if (!hydrated) return { meetings: [] as Meeting[], markers: [] as Meeting[], conflicts: [] as Conflict[], counts: { inbox: 0, calendar: 0, waiting: 0 } };
    const today = startOfDay(new Date());
    // Custody markers (e.g. "My Kids") come off the agenda; Today shows them as a strip instead.
    const markers = s.data.meetings.filter((m) => custodyOf(m, family));
    const meetings = s.data.meetings.filter((m) => !custodyOf(m, family) && calendarVisible(m.calendar ?? "Personal")).sort((a, b) => +new Date(a.start) - +new Date(b.start));
    const conflicts = findConflicts(meetings, isAway);
    const openInbox = s.data.inbox.filter((m) => (s.data.inboxStatus[m.id] ?? "open") === "open").length;
    const todayIso = isoDate(today);
    const overdue = s.data.waiting.filter((w) => w.status === "waiting" && w.expectedBy && w.expectedBy < todayIso).length;
    return { meetings, markers, conflicts, counts: { inbox: openInbox, calendar: conflicts.length, waiting: overdue } };
  }, [hydrated, s.data, calendarVisible, isAway, family]);
  const { markers } = derived;
  const custodyOn = useCallback((d: Date) => custodyOnDay(markers, d, family), [markers, family]);

  const value = useMemo<WorkspaceState>(
    () => ({ ...s, ...actions, ...derived, backend: { kind: backend.kind, label: backend.label }, isAway, calendarVisible, calendarColor, family, custodyOn, kidOf, syncing: !!s.syncing, hydrated }),
    [s, actions, derived, backend.kind, backend.label, isAway, calendarVisible, calendarColor, family, custodyOn, kidOf, hydrated],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWorkspace() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return v;
}
