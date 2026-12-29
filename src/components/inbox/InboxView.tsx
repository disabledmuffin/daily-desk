"use client";

import { CalendarPlus, Check, ExternalLink, ListTodo, Paperclip, PenLine, Receipt, Sparkle, Trash2, Undo2, X } from "lucide-react";
import { useState } from "react";
import { formatClock } from "@/lib/time";
import type { InboxItem, InboxKind, InboxStatus, MailItem } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { Button, Card, Chip, EmptyState, PageHeader, SectionTitle, Segmented, relativeDue } from "@/components/ui/kit";

type Filter = "all" | InboxKind | "mail";
type Panel = { id: string; kind: "draft" | "event" } | null;

const STATUS_TEXT: Record<Exclude<InboxStatus, "open">, string> = {
  dismissed: "Dismissed",
  todo: "Made a to-do",
  waiting: "Moved to Waiting",
  deleted: "Deleted (in Gmail Trash for 30 days)",
  drafted: "Draft saved in Gmail",
  "event-added": "Added to calendar",
};

export function InboxView() {
  const ws = useWorkspace();
  const [filter, setFilter] = useState<Filter>("all");
  const [panel, setPanel] = useState<Panel>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [events, setEvents] = useState<Record<string, EventForm>>({});
  if (!ws.hydrated) return null;

  const items = ws.data.inbox;
  const status = (m: InboxItem) => ws.data.inboxStatus[m.id] ?? "open";
  const open = items.filter((m) => status(m) === "open");
  const shown = open.filter((m) => filter === "all" || m.kind === filter);
  const handled = items.filter((m) => status(m) !== "open");

  function makeTodo(m: InboxItem) {
    ws.addTodo({
      title: m.kind === "reply" ? `Reply to ${m.from}: ${m.subject}` : m.needed.replace(/\.$/, ""),
      group: pickGroup(/bill|pay|\$/i.test(m.needed) ? "Money" : "Errands", ws.data.todoGroups),
      due: m.deadline,
      source: `From email: ${m.subject}`,
    });
    ws.setInboxStatus(m.id, "todo", `Made a to-do from “${m.subject}”`);
  }
  function saveDraft(m: InboxItem) {
    ws.saveDraft(m.id, drafts[m.id] ?? m.draft ?? "", `Saved a reply draft to Gmail for “${m.subject}” (not sent)`);
    ws.setInboxStatus(m.id, "drafted", `Marked “${m.subject}” as handled with a draft`);
    setPanel(null);
  }
  const mainCalendar = ws.backend.kind === "demo" ? "Personal" : (ws.data.calendars[0] ?? "your calendar");
  const formFor = (m: InboxItem) => events[m.id] ?? toForm(m.suggestedEvent!);
  function addEvent(m: InboxItem) {
    const f = formFor(m);
    const start = new Date(`${f.date}T${f.start}`);
    const end = new Date(`${f.date}T${f.end}`);
    if (!f.title.trim() || isNaN(+start) || isNaN(+end) || end <= start) return;
    ws.addEvent({ id: `added-${m.id}`, title: f.title.trim(), start: start.toISOString(), end: end.toISOString(), location: f.location || undefined, calendar: mainCalendar });
    ws.setInboxStatus(m.id, "event-added", `Added “${f.title.trim()}” to your calendar (you approved it)`, "calendar");
    setPanel(null);
  }

  return (
    <div className="mx-auto max-w-[1000px]">
      <PageHeader
        title="Inbox actions"
        sub={`${open.length === 0 ? "Nothing" : open.length} ${open.length === 1 ? "email needs" : "emails need"} you · from the last 7 days`}
        right={
          <Segmented<Filter>
            label="Show"
            value={filter}
            onChange={setFilter}
            options={[
              { id: "all", label: "All" },
              { id: "reply", label: "Replies" },
              { id: "action", label: "To do" },
              { id: "event", label: "Events" },
              { id: "mail", label: "All mail" },
            ]}
          />
        }
      />

      {filter === "mail" ? (
        <AllMail />
      ) : (
        <>
          {shown.length === 0 ? (
            <EmptyState>{open.length === 0 ? "Inbox is clear 🎉" : "Nothing of this kind right now."}</EmptyState>
          ) : (
            <ul className="space-y-3">
              {shown.map((m) => {
                const received = new Date(m.receivedAt);
                const isOpen = panel?.id === m.id;
                const draft = drafts[m.id] ?? m.draft ?? "";
                return (
                  <li key={m.id}>
                    <Card className="p-4 md:p-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <span className="text-[15px] font-semibold">{m.from}</span>
                        <span className="text-[14px] text-muted tabular-nums">
                          {received.toDateString() === new Date().toDateString() ? formatClock(received) : received.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                        </span>
                      </div>
                      <h2 className="mt-0.5 text-[17px] font-semibold md:text-[18px]">{m.subject}</h2>
                      <p className="mt-1 text-[16px]">{m.needed}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[14px] text-muted">
                          <Sparkle size={14} className="text-primary" aria-hidden="true" />
                          {m.reason}
                        </span>
                        {m.deadline && <Chip tone="warn">{relativeDue(m.deadline)}</Chip>}
                      </div>

                      {(m.suggestedEvent || offerDraft(m)) && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {m.suggestedEvent && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => setPanel(isOpen && panel?.kind === "event" ? null : { id: m.id, kind: "event" })}
                              aria-expanded={isOpen && panel?.kind === "event"}
                            >
                              <CalendarPlus size={16} aria-hidden="true" /> Add to calendar?
                            </Button>
                          )}
                          {offerDraft(m) && (
                            <Button
                              variant={m.suggestedEvent ? "soft" : "primary"}
                              size="sm"
                              onClick={() => setPanel(isOpen && panel?.kind === "draft" ? null : { id: m.id, kind: "draft" })}
                              aria-expanded={isOpen && panel?.kind === "draft"}
                            >
                              <PenLine size={16} aria-hidden="true" /> Draft reply
                            </Button>
                          )}
                        </div>
                      )}
                      {/* The same buttons, in the same spots, on every email. */}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button size="sm" className="w-[128px]" onClick={() => makeTodo(m)}>
                          <ListTodo size={16} aria-hidden="true" /> Make to-do
                        </Button>
                        <ReceiptButton m={m} />
                        <Button variant="ghost" size="sm" className="w-[96px]" onClick={() => ws.deleteEmail(m)} title="Moves the whole conversation to Gmail Trash">
                          <Trash2 size={16} aria-hidden="true" /> Delete
                        </Button>
                        <Button variant="ghost" size="sm" className="w-[100px]" onClick={() => ws.setInboxStatus(m.id, "dismissed", `Dismissed “${m.subject}”`)}>
                          <X size={16} aria-hidden="true" /> Dismiss
                        </Button>
                        {m.link && (
                          <a href={m.link} target="_blank" rel="noreferrer" className="inline-flex min-h-[40px] items-center gap-1 px-2 text-[14px] font-semibold text-primary">
                            Open in Gmail <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        )}
                      </div>

                      {isOpen && panel?.kind === "event" && m.suggestedEvent && (
                        <div className="mt-4 rounded-xl border border-line bg-bg p-4">
                          <p className="text-[14px] text-muted">
                            {m.suggestedEvent.guessed ? "I couldn’t read the exact date or time from this email, so check these first. " : "Check the details. "}
                            It goes on your {mainCalendar} calendar only when you tap Add event.
                          </p>
                          <EventFields id={m.id} value={formFor(m)} onChange={(f) => setEvents((x) => ({ ...x, [m.id]: f }))} />
                          <div className="mt-3 flex gap-2">
                            <Button variant="primary" size="sm" onClick={() => addEvent(m)}>
                              <Check size={16} aria-hidden="true" /> Add event
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setPanel(null)}>
                              Not now
                            </Button>
                          </div>
                        </div>
                      )}

                      {isOpen && panel?.kind === "draft" && (
                        <div className="mt-4 rounded-xl border border-line bg-bg p-4">
                          <label htmlFor={`draft-${m.id}`} className="text-[14px] text-muted">
                            Reply to {m.from}. Edit it as you like. It’s saved as a draft in the same Gmail thread and never sent.
                          </label>
                          <textarea
                            id={`draft-${m.id}`}
                            value={draft}
                            onChange={(e) => setDrafts((d) => ({ ...d, [m.id]: e.target.value }))}
                            rows={4}
                            className="mt-2 w-full rounded-lg border border-line bg-surface p-3 text-[16px] focus:border-primary focus:outline-none"
                          />
                          <div className="mt-3 flex gap-2">
                            <Button variant="primary" size="sm" onClick={() => saveDraft(m)}>
                              Save to Gmail drafts
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setPanel(null)}>
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}

          {handled.length > 0 && (
            <section className="mt-10">
              <SectionTitle count={handled.length}>Handled</SectionTitle>
              <Card>
                <ul>
                  {handled.map((m) => {
                    const st = status(m) as Exclude<InboxStatus, "open">;
                    return (
                      <li key={m.id} className="flex flex-wrap items-center gap-3 border-line px-4 py-3 not-last:border-b">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{m.subject}</span>
                          <span className="text-[14px] text-muted">
                            {m.from} · {STATUS_TEXT[st]}
                          </span>
                        </span>
                        {st === "drafted" && (
                          <a
                            href="https://mail.google.com/mail/#drafts"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[40px] items-center gap-1 text-[14px] font-semibold text-primary"
                          >
                            Open in Gmail <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        )}
                        {st === "deleted" && (
                          <a href="https://mail.google.com/mail/#trash" target="_blank" rel="noreferrer" className="inline-flex min-h-[40px] items-center gap-1 text-[14px] font-semibold text-primary">
                            Open Trash <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        )}
                        {st !== "deleted" && (
                          <Button variant="ghost" size="sm" onClick={() => ws.setInboxStatus(m.id, "open", `Put “${m.subject}” back in Inbox actions`)}>
                            <Undo2 size={16} aria-hidden="true" /> Undo
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </section>
          )}
        </>
      )}

      <p className="mt-8 text-[14px] text-muted">
        Daily Desk never sends email. Replies wait in your Gmail drafts until you send them yourself. Delete moves the whole conversation to Gmail Trash, where you can restore it for 30 days.
      </p>
    </div>
  );
}

type EventForm = { title: string; date: string; start: string; end: string; location: string };

const pad = (n: number) => String(n).padStart(2, "0");
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function toForm(e: NonNullable<InboxItem["suggestedEvent"]>): EventForm {
  const s = new Date(e.start);
  return { title: e.title, date: `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}`, start: hhmm(s), end: hhmm(new Date(e.end)), location: e.location ?? "" };
}

function pickGroup(wanted: string, groups: string[]) {
  return groups.includes(wanted) || groups.length === 0 ? wanted : groups[0];
}

function EventFields({ id, value, onChange }: { id: string; value: EventForm; onChange: (f: EventForm) => void }) {
  const field = "mt-1 block w-full rounded-lg border border-line bg-surface px-3 py-2 text-[16px]";
  const set = (k: keyof EventForm) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
      <label className="col-span-2 text-[14px] text-muted md:col-span-4">
        Title
        <input id={`ev-title-${id}`} className={field} value={value.title} onChange={set("title")} />
      </label>
      <label className="col-span-2 text-[14px] text-muted">
        Date
        <input type="date" className={field} value={value.date} onChange={set("date")} />
      </label>
      <label className="text-[14px] text-muted">
        Starts
        <input type="time" className={field} value={value.start} onChange={set("start")} />
      </label>
      <label className="text-[14px] text-muted">
        Ends
        <input type="time" className={field} value={value.end} onChange={set("end")} />
      </label>
      <label className="col-span-2 text-[14px] text-muted md:col-span-4">
        Where (optional)
        <input className={field} value={value.location} onChange={set("location")} />
      </label>
    </div>
  );
}

/** Copies the email's bill/receipt attachment (or a PDF of the email) to your receipts folder. */
function ReceiptButton({ m }: { m: Pick<MailItem, "id" | "subject"> }) {
  const ws = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saved = ws.data.receipts?.[m.id];
  if (saved) {
    return (
      <span className="inline-flex min-h-[40px] w-[150px] items-center justify-center gap-1.5 text-[14px] font-semibold text-primary" title={saved.join(", ")}>
        <Check size={16} aria-hidden="true" /> Saved
      </span>
    );
  }
  return (
    <>
      <Button
        size="sm"
        className="w-[150px]"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await ws.saveReceipt(m);
          } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
          } finally {
            setBusy(false);
          }
        }}
        title="Saves a bill or receipt attachment, or a PDF of the email, to your receipts folder"
      >
        <Receipt size={16} aria-hidden="true" /> {busy ? "Saving…" : "Save receipt"}
      </Button>
      {error && (
        <span role="alert" className="basis-full text-[14px] text-away-ink">
          {error}
        </span>
      )}
    </>
  );
}

/** Every recent inbox email, for saving receipts or deleting. */
function AllMail() {
  const ws = useWorkspace();
  const mail = (ws.data.recent ?? []).filter((m) => ws.data.inboxStatus[m.id] !== "deleted");
  if (!ws.data.recent) return <EmptyState>Update your Google script to see all mail here.</EmptyState>;
  if (mail.length === 0) return <EmptyState>No email in the last two weeks.</EmptyState>;
  return (
    <Card>
      <ul>
        {mail.map((m) => {
          const d = new Date(m.receivedAt);
          return (
            <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-line px-4 py-3 not-last:border-b">
              <span className="min-w-0 flex-1 basis-[240px]">
                <span className="flex items-baseline gap-2">
                  <span className="truncate text-[15px] font-semibold">{m.from}</span>
                  <span className="shrink-0 text-[13px] text-muted tabular-nums">
                    {d.toDateString() === new Date().toDateString() ? formatClock(d) : d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                  </span>
                </span>
                <span className="flex items-center gap-1.5 truncate text-[15px]">
                  {!!m.attachments && <Paperclip size={14} className="shrink-0 text-muted" aria-label={`${m.attachments} attachments`} />}
                  <span className="truncate">{m.subject}</span>
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-1">
                <ReceiptButton m={m} />
                <Button variant="ghost" size="sm" onClick={() => ws.deleteEmail(m)} aria-label={`Delete “${m.subject}”`} title="Moves the whole conversation to Gmail Trash">
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
                {m.link && (
                  <a href={m.link} target="_blank" rel="noreferrer" aria-label={`Open “${m.subject}” in Gmail`} className="grid min-h-[40px] min-w-[40px] place-items-center text-primary">
                    <ExternalLink size={16} aria-hidden="true" />
                  </a>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/**
 * Only offer a reply when the question looks like a person asking. Automated
 * mail (bank or store notices) often has "Have questions?" or a link with "?".
 * The script filters these too; this also covers mail synced before that.
 */
function offerDraft(m: InboxItem) {
  if (m.draft === undefined) return false;
  return !/https?:|www\.|\.(com|net|org)\b|\/[\w-]+\?|^(have|any|got) questions\?|need (help|assistance)\?|questions\?$/i.test(m.needed.trim());
}
