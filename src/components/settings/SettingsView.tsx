"use client";

import { useState, type ReactNode } from "react";
import type { Automation, Settings, Theme } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";
import { CAL_COLOR } from "@/components/calendar/CalendarView";
import { Button, Card, Chip, PageHeader, Segmented } from "@/components/ui/kit";

const AUTOMATION: { id: Automation; label: string; text: string }[] = [
  { id: "suggest", label: "Suggest only", text: "Nothing happens until you ask." },
  { id: "prepare", label: "Prepare", text: "Sorts your inbox and prepares to-dos and reply drafts for you to review." },
  { id: "proactive", label: "Proactive", text: "Also checks on Waiting items by itself." },
];

const SCOPES = [
  ["Sign in", "Confirms it’s you, so only you can use your Daily Desk"],
  ["Google Calendar", "Read events; add events only after you approve them"],
  ["Gmail", "Read mail to find what needs you; save drafts (it can never send)"],
  ["Google Tasks", "Two-way sync of your to-dos"],
];

export function SettingsView() {
  const ws = useWorkspace();
  const [confirmReset, setConfirmReset] = useState(false);
  if (!ws.hydrated) return null;
  const s = ws.settings;
  const set = (patch: Partial<Settings>, note: string) => ws.updateSettings(patch, note);

  return (
    <div className="mx-auto max-w-[800px]">
      <PageHeader title="Settings" sub="Saved on this device for now. Once you sign in with Google, settings follow you to every device." />

      <div className="space-y-5">
        <Section title="Data source" hint="Where Daily Desk gets your mail, calendar and to-dos. Switching never loses what you've done.">
          <div className="space-y-2">
            <div className={`rounded-xl border p-3 ${ws.backend.kind === "demo" ? "border-primary bg-primary-soft/50" : "border-line"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">Demo workspace</span>
                {ws.backend.kind === "demo" && <Chip tone="green">In use</Chip>}
              </div>
              <p className="text-[14px] text-muted">Sample data kept in this browser. Nothing leaves your device.</p>
            </div>
            <div className="rounded-xl border border-dashed border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">Your Google account</span>
                <Chip>Set up later</Chip>
              </div>
              <p className="text-[14px] text-muted">
                Uses a small Google Apps Script in your own account to sync Gmail, Calendar and Google Tasks every hour, even when the app is closed.
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[14px] text-muted">
            <span>Last synced {new Date(ws.data.syncedAt).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" })}</span>
            <Button size="sm" onClick={() => void ws.syncNow()}>
              Sync now
            </Button>
            {ws.syncError && <span className="text-away-ink">Last sync failed: {ws.syncError}</span>}
          </div>
        </Section>

        <Section title="Appearance">
          <Segmented<Theme>
            label="Theme"
            value={s.theme}
            onChange={(theme) => set({ theme }, `Changed appearance to ${theme}`)}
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
            onChange={(defaultRange) => set({ defaultRange }, `Today now opens on ${defaultRange === "7d" ? "Next 7 days" : "Next 30 days"}`)}
            options={[
              { id: "7d", label: "Next 7 days" },
              { id: "30d", label: "Next 30 days" },
            ]}
          />
        </Section>

        <Section title="Calendars" hint="Which Google calendars appear in Today and Calendar.">
          <ul className="space-y-1">
            {ws.data.calendars.map((c) => (
              <li key={c}>
                <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-[16px]">
                  <input
                    type="checkbox"
                    checked={ws.calendarVisible(c)}
                    onChange={(e) => set({ calendars: { ...s.calendars, [c]: e.target.checked } }, `${e.target.checked ? "Showing" : "Hiding"} the ${c} calendar`)}
                    className="h-5 w-5 accent-[var(--primary)]"
                  />
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: CAL_COLOR[c] }} aria-hidden="true" />
                  {c}
                </label>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Assistant" hint="Sending email and changing your calendar always need your tap, at every level.">
          <div role="radiogroup" aria-label="Automation level" className="space-y-2">
            {AUTOMATION.map((a) => (
              <label key={a.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${s.automation === a.id ? "border-primary bg-primary-soft/50" : "border-line"}`}>
                <input
                  type="radio"
                  name="automation"
                  checked={s.automation === a.id}
                  onChange={() => set({ automation: a.id }, `Assistant level set to “${a.label}”`)}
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

        <Section title="Google permissions" hint="What the Apps Script will be allowed to do once you set it up. You approve these in Google’s own screen.">
          <ul className="space-y-1.5 text-[15px]">
            {SCOPES.map(([name, why]) => (
              <li key={name}>
                <strong className="font-semibold">{name}:</strong> <span className="text-muted">{why}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[14px] text-muted">
            You can revoke access any time at{" "}
            <a className="font-semibold text-primary underline" href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">
              myaccount.google.com/permissions
            </a>
            .
          </p>
        </Section>

        <Section title="Demo data" hint="Clears ticks, to-dos, history and settings on this device and starts the demo fresh.">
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
              <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button size="sm" onClick={() => setConfirmReset(true)}>
              Reset demo data
            </Button>
          )}
        </Section>
      </div>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <Card className="p-5">
      <h2 className="text-[18px] font-semibold">{title}</h2>
      {hint && <p className="mt-0.5 mb-3 text-[14px] text-muted">{hint}</p>}
      <div className={hint ? "" : "mt-3"}>{children}</div>
    </Card>
  );
}
