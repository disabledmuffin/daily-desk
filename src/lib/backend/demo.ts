// Demo backend: seeded data, nothing leaves the browser.
import { demoFinances, demoRecent, DEMO_CALENDARS, DEMO_STATUS_FINDINGS, TODO_GROUPS, demoInbox, demoIsAway, demoMeetings, demoPlan, demoReview, demoTodos, demoWaiting } from "../demo-data";
import { addDays, isoDate, startOfDay } from "../time";
import type { Backend, RemoteSnapshot } from "./types";

export const demoBackend: Backend = {
  kind: "demo",
  label: "Demo workspace",
  initial(now: Date): RemoteSnapshot {
    const today = startOfDay(now);
    const awayDays = Array.from({ length: 31 }, (_, i) => addDays(today, i))
      .filter((d) => demoIsAway(d, today))
      .map(isoDate);
    return {
      syncedAt: now.toISOString(),
      calendars: [...DEMO_CALENDARS],
      meetings: demoMeetings(today, 31),
      awayDays,
      inbox: demoInbox(today),
      recent: demoRecent(now),
      receipts: {},
      inboxStatus: {},
      todoGroups: [...TODO_GROUPS],
      todos: demoTodos(today),
      waiting: demoWaiting(today),
      plan: demoPlan,
      review: demoReview,
      finances: demoFinances(now),
    };
  },
  async sync() {
    return null; // demo data only changes when you change it
  },
  async apply() {
    /* nothing to send anywhere */
  },
  async saveReceipt(messageId) {
    // Demo: pretend. Nothing is uploaded anywhere.
    const m = demoRecent(new Date()).find((x) => x.id === messageId);
    return { files: [m?.attachments ? `${m.subject.replace(/[^\w ]+/g, "")}.pdf` : `${m?.subject ?? "Email"}.pdf`], already: false };
  },
  async checkWaiting(item) {
    return DEMO_STATUS_FINDINGS[item.id] ?? { resolved: false, evidence: `No reply from ${item.who} yet.` };
  },
};
