"use client";

import { useEffect, useState, type ReactNode } from "react";
import { parseConnect } from "@/lib/backend/apps-script";
import type { Automation, Settings, Theme } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { Button, Card, Chip, PageHeader, Segmented } from "@/components/ui/kit";

const AUTOMATION: { id: Automation; label: string; text: string }[] = [
  {
    id: "suggest",
    label: "Suggest only",
    text: "Nothing happens until you ask.",
  },
  {
    id: "prepare",
    label: "Prepare",
    text: "Sorts your inbox and prepares to-dos and reply drafts for you to review.",
  },
  {
    id: "proactive",
    label: "Proactive",
    text: "Also checks on Waiting items by itself.",
  },
];

const SCOPES = [
  [
    "Gmail",
    "Read mail to find what needs you; save drafts (the script has no code that sends)",
  ],
  [
    "Google Calendar",
    "Read events; add events only after you approve them in the app",
  ],
  ["Google Tasks", "Two-way sync of your to-dos (each task list is a group)"],
  [
    "Google Sheets and Drive",
    "Keep Waiting items and a log in one private Sheet it creates",
  ],
  ["Run when you’re away", "The hourly sync"],
];

/** Pulls the connect payload out of a full link or a bare code. */
function connectFrom(text: string) {
  const t = text.trim();
  const m = t.match(/[?&]connect=([^&#\s]+)/);
  return parseConnect(m ? decodeURIComponent(m[1]) : t);
}

export function SettingsView() {
  const ws = useWorkspace();
  const [confirmReset, setConfirmReset] = useState(false);
  const [paste, setPaste] = useState("");
  const [pasteError, setPasteError] = useState("");
  // A bad link opened directly (?connect=…) explains itself here.
  const [linkError] = useState(() => {
    if (typeof window === "undefined") return "";
    const raw = new URLSearchParams(window.location.search).get("connect");
    if (!raw) return "";
    const c = parseConnect(raw);
    return c.ok ? "" : c.error;
  });
  const { hydrated, setDataSource } = ws;

  // Opening your connect link lands here with ?connect=… : switch to your Google account.
  useEffect(() => {
    if (!hydrated) return;
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("connect");
    if (!raw) return;
    const c = parseConnect(raw);
    if (c.ok)
      setDataSource(
        { kind: "apps-script", url: c.url, key: c.key },
        "Connected Daily Desk to your Google account",
      );
    params.delete("connect");
    window.history.replaceState(
      null,
      "",
      window.location.pathname + (params.size ? `?${params}` : ""),
    );
  }, [hydrated, setDataSource]);

  if (!ws.hydrated) return null;
  const live = ws.backend.kind === "apps-script";
  function connectPasted() {
    const c = connectFrom(paste);
    setPasteError(c.ok ? "" : c.error);
    if (c.ok) {
      ws.setDataSource(
        { kind: "apps-script", url: c.url, key: c.key },
        "Connected Daily Desk to your Google account",
      );
      setPaste("");
    }
  }
  const s = ws.settings;
  const set = (patch: Partial<Settings>, note: string) =>
    ws.updateSettings(patch, note);

  return (
    <div className="mx-auto max-w-[800px]">
      <PageHeader title="Settings" sub="Saved on this device." />

      <div className="space-y-5">
        <Section
          title="Data source"
          hint="Where Daily Desk gets your mail, calendar and to-dos. Switching never loses what you've done."
        >
          <div className="space-y-2">
            <div
              className={`rounded-xl border p-3 ${live ? "border-primary bg-primary-soft/50" : "border-line"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">Your Google account</span>
                {live ? (
                  <Chip tone="green">In use</Chip>
                ) : (
                  <Chip>Not connected</Chip>
                )}
              </div>
              <p className="text-[14px] text-muted">
                A small Google Apps Script in your own account syncs Gmail,
                Calendar and Google Tasks every hour, even when the app is
                closed. Nothing goes through anyone else’s server.
              </p>
              {!live && (
                <div className="mt-3">
                  <label htmlFor="connect" className="text-[14px] text-muted">
                    Paste your connect link (from the “Setup” tab of your Daily
                    Desk data Sheet):
                  </label>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <input
                      id="connect"
                      value={paste}
                      onChange={(e) => {
                        setPaste(e.target.value);
                        setPasteError("");
                      }}
                      placeholder="https://disabledmuffin.github.io/daily-desk/settings/?connect=…"
                      className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-[16px]"
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={connectPasted}
                      disabled={!paste.trim()}
                    >
                      Connect
                    </Button>
                  </div>
                  {(pasteError || linkError) && (
                    <p className="mt-1 text-[14px] text-away-ink">
                      {pasteError || linkError}
                    </p>
                  )}
                  <p className="mt-2 text-[13px] text-muted">
                    On iPhone, paste it here inside the Home Screen app: links
                    opened in Safari don’t reach the Home Screen app.
                  </p>
                </div>
              )}
            </div>
            <div
              className={`rounded-xl border p-3 ${!live ? "border-primary bg-primary-soft/50" : "border-line"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">Demo workspace</span>
                {!live ? (
                  <Chip tone="green">In use</Chip>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      ws.setDataSource(
                        { kind: "demo" },
                        "Switched back to the demo workspace",
                      )
                    }
                  >
                    Switch to demo
                  </Button>
                )}
              </div>
              <p className="text-[14px] text-muted">
                Sample data kept in this browser. Nothing leaves your device.
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[14px] text-muted">
            <span>
              {ws.syncing
                ? "Syncing…"
                : +new Date(ws.data.syncedAt) > 0
                  ? `Last synced ${new Date(ws.data.syncedAt).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}`
                  : "Not synced yet"}
            </span>
            <Button
              size="sm"
              onClick={() => void ws.syncNow()}
              disabled={ws.syncing}
            >
              Sync now
            </Button>
            {ws.syncError && (
              <span className="text-away-ink">
                Last sync failed: {ws.syncError}
              </span>
            )}
          </div>
        </Section>

        <Section title="Appearance">
          <Segmented<Theme>
            label="Theme"
            value={s.theme}
            onChange={(theme) =>
              set({ theme }, `Changed appearance to ${theme}`)
            }
            options={[
              { id: "light", label: "Light" },
              { id: "dark", label: "Dark" },
              { id: "system", label: "System" },
            ]}
          />
        </Section>

        <Section title="Today" hint="Which range opens first on Today.">
          <Segmented<Settings["defaultRange"]>
            label="Default range"
            value={s.defaultRange}
            onChange={(defaultRange) =>
              set(
                { defaultRange },
                `Today now opens on ${defaultRange === "7d" ? "Next 7 days" : "Next 30 days"}`,
              )
            }
            options={[
              { id: "7d", label: "Next 7 days" },
              { id: "30d", label: "Next 30 days" },
            ]}
          />
        </Section>

        <Section
          title="Calendars"
          hint="Which Google calendars appear in Today and Calendar."
        >
          <ul className="space-y-1">
            {ws.data.calendars.map((c) => (
              <li key={c}>
                <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-[16px]">
                  <input
                    type="checkbox"
                    checked={ws.calendarVisible(c)}
                    onChange={(e) =>
                      set(
                        {
                          calendars: { ...s.calendars, [c]: e.target.checked },
                        },
                        `${e.target.checked ? "Showing" : "Hiding"} the ${c} calendar`,
                      )
                    }
                    className="h-5 w-5 accent-[var(--primary)]"
                  />
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: ws.calendarColor(c) }}
                    aria-hidden="true"
                  />
                  {c}
                </label>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Kids" hint="Only kept on this device, never in Daily Desk’s public code. Enter it on each device you use.">
          <FamilyForm />
        </Section>

        <Section
          title="Assistant"
          hint="Sending email and changing your calendar always need your tap, at every level."
        >
          <div
            role="radiogroup"
            aria-label="Automation level"
            className="space-y-2"
          >
            {AUTOMATION.map((a) => (
              <label
                key={a.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${s.automation === a.id ? "border-primary bg-primary-soft/50" : "border-line"}`}
              >
                <input
                  type="radio"
                  name="automation"
                  checked={s.automation === a.id}
                  onChange={() =>
                    set(
                      { automation: a.id },
                      `Assistant level set to “${a.label}”`,
                    )
                  }
                  className="mt-1 h-5 w-5 accent-[var(--primary)]"
                />
                <span>
                  <span className="block font-semibold">{a.label}</span>
                  <span className="block text-[14px] text-muted">{a.text}</span>
                </span>
              </label>
            ))}
          </div>
        </Section>

        <Section
          title="Google permissions"
          hint="What your Apps Script is allowed to do. You approve these once, in Google’s own screen."
        >
          <ul className="space-y-1.5 text-[15px]">
            {SCOPES.map(([name, why]) => (
              <li key={name}>
                <strong className="font-semibold">{name}:</strong>{" "}
                <span className="text-muted">{why}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[14px] text-muted">
            You can revoke access any time at{" "}
            <a
              className="font-semibold text-primary underline"
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noreferrer"
            >
              myaccount.google.com/permissions
            </a>
            .
          </p>
        </Section>

        {!live && (
          <Section
            title="Demo data"
            hint="Clears ticks, to-dos, history and settings on this device and starts the demo fresh."
          >
            {confirmReset ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[15px]">Reset everything?</span>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    ws.resetDemo();
                    setConfirmReset(false);
                  }}
                >
                  Yes, reset
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button size="sm" onClick={() => setConfirmReset(true)}>
                Reset demo data
              </Button>
            )}
          </Section>
        )}
      </div>
    </div>
  );
}

function FamilyForm() {
  const ws = useWorkspace();
  const saved = ws.settings.family;
  const [kids, setKids] = useState(saved?.kids.join(", ") ?? "");
  const [withYou, setWithYou] = useState(saved?.withYou ?? "");
  const [withOther, setWithOther] = useState(saved?.withOther ?? "");
  const [otherName, setOtherName] = useState(saved?.otherName ?? "");
  const [done, setDone] = useState(false);
  const field = "mt-1 block min-h-[44px] w-full rounded-lg border border-line bg-surface px-3 text-[16px] text-ink";
  const edit = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    set(e.target.value);
    setDone(false);
  };
  function save() {
    const family = { kids: kids.split(",").map((k) => k.trim()).filter(Boolean), withYou: withYou.trim(), withOther: withOther.trim(), otherName: otherName.trim() };
    ws.updateSettings({ family }, "Updated kids settings");
    setDone(true);
  }
  return (
    <div className="space-y-3">
      <label className="block text-[14px] text-muted">
        Kids’ first names, as they appear in event titles (separate with commas)
        <input className={field} value={kids} onChange={edit(setKids)} placeholder="Ava, Ben" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[14px] text-muted">
          All-day event that means they’re with you
          <input className={field} value={withYou} onChange={edit(setWithYou)} placeholder="My Kids" />
        </label>
        <label className="block text-[14px] text-muted">
          All-day event that means they’re with their other parent
          <input className={field} value={withOther} onChange={edit(setWithOther)} placeholder="Jordan Kids" />
        </label>
      </div>
      <label className="block text-[14px] text-muted sm:w-1/2">
        Other parent’s name (shown as “With …”)
        <input className={field} value={otherName} onChange={edit(setOtherName)} placeholder="Jordan" />
      </label>
      <div className="flex items-center gap-3">
        <Button variant="primary" size="sm" onClick={save}>
          Save
        </Button>
        {done && <span className="text-[14px] text-muted">Saved. Today now uses these.</span>}
      </div>
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <Card className="p-5">
      <h2 className="text-[18px] font-semibold">{title}</h2>
      {hint && <p className="mt-0.5 mb-3 text-[14px] text-muted">{hint}</p>}
      <div className={hint ? "" : "mt-3"}>{children}</div>
    </Card>
  );
}
