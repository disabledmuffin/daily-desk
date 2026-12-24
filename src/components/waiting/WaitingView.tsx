"use client";

import { Check, PenLine, Search, Sparkle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { parseWaiting, type ParsedWaiting } from "@/lib/parse-waiting";
import type { WaitingItem } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { Button, Card, Chip, EmptyState, PageHeader, SectionTitle, daysFromToday, shortDate } from "@/components/ui/kit";

export function WaitingView() {
  const ws = useWorkspace();
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ParsedWaiting | null>(null);
  const [notParsed, setNotParsed] = useState(false);
  const [findings, setFindings] = useState<Record<string, string>>({});
  const [nudge, setNudge] = useState<{ id: string; text: string } | null>(null);
  const [nudged, setNudged] = useState<Record<string, boolean>>({});
  if (!ws.hydrated) return null;

  const waiting = ws.data.waiting.filter((w) => w.status === "waiting");
  const resolved = ws.data.waiting.filter((w) => w.status === "resolved");
  const overdue = waiting.filter((w) => w.expectedBy && daysFromToday(w.expectedBy) < 0).length;

  function submit(e: FormEvent) {
    e.preventDefault();
    const p = parseWaiting(text);
    setPreview(p);
    setNotParsed(!p);
  }
  async function check(w: WaitingItem) {
    setFindings((x) => ({ ...x, [w.id]: "Checking…" }));
    const f = await ws.checkWaiting(w);
    setFindings((x) => ({ ...x, [w.id]: f.evidence }));
    if (f.resolved) ws.updateWaiting(w.id, { status: "resolved", evidence: f.evidence }, `Checked “${w.what}”: resolved. ${f.evidence}`);
    else ws.log("waiting", `Checked “${w.what}”: still waiting. ${f.evidence}`);
  }
  function draftNudge(w: WaitingItem) {
    const ago = -daysFromToday(w.since);
    setNudge({
      id: w.id,
      text: `Hi ${w.who.split(" ")[0]},\n\nJust following up on my note from ${shortDate(w.since)} (${ago} days ago) about ${w.what.charAt(0).toLowerCase() + w.what.slice(1)}. Any update when you get a chance?\n\nThanks,\nTim`,
    });
  }

  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader title="Waiting" sub={`${waiting.length} open${overdue ? ` · ${overdue} overdue` : ""}`} />

      <form onSubmit={submit} className="flex items-center gap-2 rounded-2xl border border-line bg-surface py-2 pr-2 pl-4 focus-within:border-primary">
        <Sparkle size={20} className="shrink-0 text-primary" aria-hidden="true" />
        <label htmlFor="waiting-input" className="sr-only">
          Add something you are waiting for, in your own words
        </label>
        <input
          id="waiting-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Like “waiting on Sam for the concert tickets by Friday”"
          autoComplete="off"
          className="min-h-[44px] min-w-0 flex-1 bg-transparent text-[16px] placeholder:text-muted focus:outline-none"
        />
        <Button type="submit" variant="primary" disabled={!text.trim()}>
          Add
        </Button>
      </form>
      {notParsed && <p className="mt-2 text-[14px] text-away-ink">I couldn’t tell who you’re waiting on. Try “waiting on [person] for [thing]”.</p>}
      {preview && (
        <Card className="mt-3 p-4">
          <p className="text-[14px] text-muted">Check this before it’s saved:</p>
          <p className="mt-1 text-[16px]">
            Waiting on <strong>{preview.who}</strong> for <strong>{preview.what}</strong>
            {preview.expectedBy && <> by {shortDate(preview.expectedBy)}</>}
          </p>
          <div className="mt-3 flex gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                ws.addWaiting({ ...preview, since: new Date().toISOString().slice(0, 10) });
                setPreview(null);
                setText("");
              }}
            >
              <Check size={16} aria-hidden="true" /> Save
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>
              Cancel
            </Button>
          </div>
        </Card>
      )}

      <ul className="mt-8 space-y-3">
        {waiting.length === 0 && <EmptyState>Not waiting on anyone right now.</EmptyState>}
        {waiting.map((w) => {
          const late = w.expectedBy ? daysFromToday(w.expectedBy) : null;
          return (
            <li key={w.id}>
              <Card className="p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-[17px] font-semibold">{w.what}</h2>
                    <p className="text-[15px] text-muted">
                      From {w.who} · asked {-daysFromToday(w.since)} days ago
                    </p>
                  </div>
                  {w.expectedBy && <Chip tone={late! < 0 ? "warn" : "muted"}>{late! < 0 ? `${-late!} ${late === -1 ? "day" : "days"} overdue` : `Expected ${shortDate(w.expectedBy)}`}</Chip>}
                </div>
                {findings[w.id] && (
                  <p className="mt-3 rounded-lg bg-bg px-3 py-2 text-[14px]">
                    <Sparkle size={13} className="mr-1 inline text-primary" aria-hidden="true" />
                    {findings[w.id]}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => check(w)}>
                    <Search size={16} aria-hidden="true" /> Check status
                  </Button>
                  <Button size="sm" onClick={() => draftNudge(w)} disabled={nudged[w.id]}>
                    <PenLine size={16} aria-hidden="true" /> {nudged[w.id] ? "Nudge saved in Gmail" : "Draft a nudge"}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => ws.updateWaiting(w.id, { status: "resolved", evidence: "You marked it done." }, `Marked “${w.what}” as resolved`)}>
                    <Check size={16} aria-hidden="true" /> Got it
                  </Button>
                </div>
                {nudge?.id === w.id && (
                  <div className="mt-4 rounded-xl border border-line bg-bg p-4">
                    <label htmlFor={`nudge-${w.id}`} className="text-[14px] text-muted">
                      Follow-up to {w.who}, saved as a draft in the original thread. Never sent.
                    </label>
                    <textarea
                      id={`nudge-${w.id}`}
                      value={nudge.text}
                      onChange={(e) => setNudge({ id: w.id, text: e.target.value })}
                      rows={6}
                      className="mt-2 w-full rounded-lg border border-line bg-surface p-3 text-[16px] focus:border-primary focus:outline-none"
                    />
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          ws.saveDraft(`waiting:${w.id}`, nudge!.text, `Saved a follow-up draft to ${w.who} about “${w.what}” (not sent)`);
                          setNudged((x) => ({ ...x, [w.id]: true }));
                          setNudge(null);
                        }}
                      >
                        Save to Gmail drafts
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setNudge(null)}>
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

      {resolved.length > 0 && (
        <section className="mt-10">
          <SectionTitle count={resolved.length}>Resolved</SectionTitle>
          <Card>
            <ul>
              {resolved.map((w) => (
                <li key={w.id} className="border-line px-4 py-3 not-last:border-b">
                  <span className="block font-semibold">{w.what}</span>
                  <span className="text-[14px] text-muted">
                    {w.who} · {w.evidence}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}
    </div>
  );
}
