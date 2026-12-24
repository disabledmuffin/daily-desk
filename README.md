# Daily Desk

A calm personal assistant for email, tasks and your calendar. See `DAILY_DESK_BUILD_SPEC.md` (in the project files) for the full spec.

**Status: Phase 2 (all screens on demo data).** Everything runs on seeded demo data stored in the browser. Nothing connects to Google or Claude yet. See `docs/DECISIONS.md` for how this differs from the original spec (personal use).

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (timeline window, formatting)
npm run build      # static site in out/ (no server needed); set NEXT_PUBLIC_BASE_PATH=/repo-name for GitHub Pages
npx serve out      # try the built site locally (offline mode + install work here)
```

`npm run preview:build` makes `dist-preview/index.html`, one self-contained page of the app (hash routing instead of Next.js routing) used for the shareable Claude artifact preview.

`node scripts/mockups.mjs [outdir]` saves full-page images of every screen while the app runs; `node scripts/smoke.mjs` clicks through every screen.

Optional: `npm run screens` takes desktop, tablet and phone screenshots into `/tmp/shots` while the app runs (needs Chrome; set `CHROME_PATH` if it isn't `/usr/bin/google-chrome`).

## What's in Phase 1

- Next.js 16 (App Router) + TypeScript + Tailwind CSS 4, design tokens as CSS variables in `src/app/globals.css` (light and dark palettes).
- Fraunces (headings) and Inter (body) via `next/font`, self-hosted at build time.
- PWA: `src/app/manifest.ts`, icons in `public/icons`, service worker `public/sw.js` (caches the app shell only, never API data).
- Shell: sidebar (desktop), icon rail (tablet), bottom tab bar (phone), "Ask your assistant…" bar on every screen.
- **Today**: time-aware greeting, summary line, Next 7 days / Next 30 days tabs. Today is an emphasised agenda (past events faded, next one marked); the following days are agenda cards, Away days in peach, meeting cards, Plan today (tick, drag or Alt+↑/↓ to reorder), Coming up, Since last review.
- Ticking a task or asking the assistant writes a History entry (stored in the browser for now).
- **Inbox actions**: emails that need you, each with a reason and deadline; draft reply (saved as a Gmail draft, never sent), Add to calendar? for flights/hotels/appointments (only after you confirm), make a to-do, move to Waiting, dismiss, undo.
- **To-dos**: life-area groups, add in plain sentences with a confirm step, by-group or by-date views. Google Tasks two-way sync is shown as demo.
- **Calendar**: week and month views, calendar colours, warnings for clashes and events on Away days.
- **Waiting**: add in plain sentences, check status, draft a nudge, mark resolved.
- **History**: everything logged, with search and type filter.
- **Settings**: appearance (light/dark/system), default Today range, which calendars to show, assistant level, Google permissions overview, reset demo data.

## Data sources

Screens never fetch data themselves. They read the workspace store (`src/lib/workspace.tsx`), which talks to the active **backend** (`src/lib/backend/`):

- `demo.ts`: seeded demo data, nothing leaves the browser. Used now.
- `apps-script.ts`: your Google account through your own Google Apps Script (`apps-script/Code.gs`: hourly sync, Gmail drafts, Calendar, Google Tasks). Set it up with [apps-script/README.md](apps-script/README.md), then paste the connect link in Settings → Data source.

Both implement the same `Backend` interface (`types.ts`): `initial`, `sync`, `apply(op)`, `checkWaiting`. There is no send-email operation.

## Layout

```
src/app/              routes (Today = page.tsx), manifest, global CSS
src/components/shell  sidebar, bottom tabs, assistant bar, workspace switcher
src/components/today  Today sections
src/lib/              types, demo data, time/free-block maths (+ tests), nav, workspace store
scripts/              icon generation, screenshots, smoke test
```

## Decisions

- **Personal use (Tim, 2026-12-19):** no focus time and no business days. Weekends are ordinary days. The spec's free focus blocks, working hours and travel buffers are left out.
- Timeline shows 07:00–22:00 by default (a guess for a personal day) and stretches to fit earlier or later events.
- Range tabs are Next 7 days (default) and Next 30 days, both starting today (Tim, 2026-12-19). No timeline graphic: an agenda list instead (Tim, 2026-12-19).
- Each Plan today task shows its reason as a small line under the title (spec §2.2 "Explain why").
