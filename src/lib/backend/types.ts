// The seam between the app and where its data comes from.
// Today: the demo backend (everything in the browser). Later: the Apps Script
// backend (your Google account, synced hourly). Screens never talk to either
// directly; they read the workspace store, which talks to the active backend.
import type { Finances } from "../finances";
import type { InboxItem, InboxStatus, MailItem, Meeting, PlanTask, ReviewStats, Todo, TodoGroupNode, WaitingItem } from "../types";

/** Everything the screens show. A backend returns this on each sync. */
export type RemoteSnapshot = {
  syncedAt: string; // ISO
  calendars: string[];
  calendarColors?: Record<string, string>; // from Google
  meetings: Meeting[];
  awayDays: string[]; // YYYY-MM-DD
  inbox: InboxItem[];
  recent?: MailItem[]; // every recent inbox email
  receipts?: Record<string, string[]>; // messageId → files saved to the receipts folder
  inboxStatus: Record<string, InboxStatus>;
  todoGroups: string[]; // Google Tasks list names
  groups?: TodoGroupNode[]; // groups and subgroups made in Daily Desk (newer scripts)
  todos: Todo[];
  waiting: WaitingItem[];
  plan: PlanTask[];
  review: ReviewStats;
  finances?: Finances; // from YNAB, read by the script (newer scripts)
};

/** Changes the app asks a backend to make. There is deliberately no "send email". */
export type WriteOp =
  | { type: "addEvent"; event: Meeting } // only after you confirm in the app
  | { type: "saveDraft"; messageId: string; body: string } // Gmail draft, never sent
  | { type: "setInboxStatus"; messageId: string; status: InboxStatus }
  | { type: "trashEmail"; messageId: string; threadId?: string } // to Gmail Trash (recoverable for 30 days), only when you tap Delete
  | { type: "addTodo"; todo: Todo }
  | { type: "updateTodo"; id: string; patch: Partial<Todo> }
  | { type: "addGroup"; group: TodoGroupNode }
  | { type: "updateGroup"; id: string; patch: Partial<Omit<TodoGroupNode, "id">> }
  | { type: "deleteGroup"; id: string }
  | { type: "addWaiting"; item: WaitingItem }
  | { type: "updateWaiting"; id: string; patch: Partial<WaitingItem> };

export type WaitingFinding = { resolved: boolean; evidence: string };
export type ReceiptResult = { files: string[]; already: boolean };

export interface Backend {
  kind: "demo" | "apps-script";
  label: string;
  /** Data to show before the first sync finishes (from cache or seed). */
  initial(now: Date): RemoteSnapshot;
  /** Fetch fresh data. Returns null when there is nothing new (demo). */
  /** force skips the server-side cache (the Sync now button). */
  sync(now: Date, force?: boolean): Promise<RemoteSnapshot | null>;
  /** Apply a change remotely. The app has already applied it locally. */
  apply(op: WriteOp): Promise<void>;
  /** Look for a reply or other sign that a Waiting item is done. */
  checkWaiting(item: WaitingItem): Promise<WaitingFinding>;
  /** Copy an email's receipt (or a PDF of it) to your receipts folder. Never twice. */
  saveReceipt(messageId: string): Promise<ReceiptResult>;
}
