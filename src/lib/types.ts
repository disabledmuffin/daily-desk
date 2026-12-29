// Shared domain types. Phase 1 uses demo data only; later phases fill these from Google + Postgres.

export type Meeting = {
  id: string;
  title: string;
  start: string; // ISO date-time
  end: string; // ISO date-time
  location?: string;
  attendees?: string[];
  calendar?: string; // which Google calendar it comes from
  allDay?: boolean;
};

export type PlanTask = {
  id: string;
  title: string;
  estimateMin: number;
  reason: string; // "Explain why" (spec §2.2)
  done: boolean;
};

export type DayFlag = "away" | "deadline" | "travel";

export type DaySummary = {
  date: string; // YYYY-MM-DD
  meetingCount: number;
  flags: DayFlag[];
  note?: string;
};

export type ReviewStats = {
  newMatters: number;
  resolved: number;
  awaitingReply: number;
};

export type NavCounts = {
  inbox: number;
  calendar: number;
  waiting: number;
};

export type InboxKind = "action" | "reply" | "event";

export type InboxItem = {
  id: string;
  from: string;
  subject: string;
  receivedAt: string; // ISO
  kind: InboxKind;
  needed: string; // one line: what's needed
  reason: string; // why it was flagged
  deadline?: string; // YYYY-MM-DD
  /** For flights, hotels, appointments: the calendar event we'd suggest. */
  suggestedEvent?: { title: string; start: string; end: string; location?: string; guessed?: boolean };
  link?: string; // open the thread in Gmail
  threadId?: string;
  draft?: string; // suggested reply text
};

/** Any recent inbox email (for All mail and Save receipt). */
export type MailItem = {
  id: string;
  threadId?: string;
  from: string;
  subject: string;
  receivedAt: string;
  link?: string;
  attachments?: number;
};

export type InboxStatus = "open" | "dismissed" | "todo" | "waiting" | "drafted" | "event-added" | "deleted";

export type TodoGroup = string; // a group id (for groups from Google Tasks lists, the list name)

/** A to-do group or subgroup. Lives in Daily Desk (your Sheet), not in Google Tasks. */
export type TodoGroupNode = { id: string; name: string; parentId?: string };

export type Todo = {
  id: string;
  title: string;
  group: TodoGroup;
  due?: string; // YYYY-MM-DD
  done: boolean;
  source?: string; // e.g. "From email: …"
  parentId?: string; // set on a subtask: the to-do it belongs to
  syncedAt?: string; // last Google Tasks sync (demo)
};

export type WaitingItem = {
  id: string;
  who: string;
  what: string;
  since: string; // YYYY-MM-DD
  expectedBy?: string; // YYYY-MM-DD
  status: "waiting" | "resolved";
  evidence?: string;
  threadId?: string; // Gmail thread to watch for a reply
  resolvedAt?: string;
};

export type Conflict = { id: string; kind: "clash" | "away"; text: string; date: string };

export type Theme = "light" | "dark" | "system";
export type Automation = "suggest" | "prepare" | "proactive";

/** key = private access key from your Apps Script (in the connect link). */
export type DataSource = { kind: "demo" } | { kind: "apps-script"; url: string; key: string };

/** Your family, for kids' events and custody days. Stays on this device. */
export type Family = {
  kids: string[]; // first names, as they appear in event titles
  withYou: string; // all-day event title meaning the kids are with you, e.g. "My Kids"
  withOther: string; // all-day event title meaning they're with their other parent
  otherName: string; // shown as "With …"
};

export type Settings = {
  theme: Theme;
  dataSource: DataSource;
  defaultRange: "7d" | "30d";
  calendars: Record<string, boolean>;
  automation: Automation;
  family?: Family;
};
