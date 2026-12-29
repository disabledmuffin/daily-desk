# Daily Desk: decisions that change the spec

Tim's decisions, newest last. These override DAILY_DESK_BUILD_SPEC.md where they differ.

## 2026-12-19

**Personal use**
- Daily Desk is for personal use. There is no focus time, no business days and no working hours. Weekends are ordinary days.
- This drops the spec's free focus blocks, the "Working hours & travel" setting and the "outside working hours" conflict check.

**Today**
- No timeline graphic. Curves were tried first, then blocks, and both were dropped.
- Today is an agenda: past events fade and the next event is marked. The days after it are agenda cards, with Away days in peach.
- The range tabs are Next 7 days (the default) and Next 30 days. There is no Tomorrow tab.
- The "Coming up" strip is removed because the day cards already cover it.
- Tim approved this layout. More items may be added later.

**Inbox actions**
- Accepted as proposed:
  - Flags emails that need Tim's action, each with a reason and a deadline when one is found.
  - Offers reply drafts, which are saved to Gmail Drafts and never sent.
  - Can turn an email into a to-do or dismiss it.
  - Newsletters and promos are kept out.
- For appointments, hotels, flights and other key events, it asks whether to create a calendar event. It never creates one without Tim's yes.
- Delivery updates are not shown.

**To-dos (was "Work tasks")**
- Renamed to "To-dos".
- To-dos are grouped by life area, such as Home, Money and Family. The list of groups will change over time.
- Two-way sync with Google Tasks: a to-do made in either place shows up in the other. This needs the `https://www.googleapis.com/auth/tasks` scope.

**Reading Room**
- Removed.
- A finances area may be added later.

**Calendar**
- No meeting briefings at all (Tim, 2026-12-19).
- Shows week and month views, and warns about clashing events and events on Away days.

**Waiting, History, Settings**
- Built as proposed. Tim raised no objections.
  - Waiting tracks what Tim expects from others, notices replies and drafts nudges.
  - History is a simple log of what the assistant did.
  - Settings covers appearance, which calendars to show and the automation level.

## 2026-12-20: How it runs (replaces spec §3 hosting, Postgres, Auth.js, Vercel Cron)

Tim chose **Google Apps Script + a home-screen app**. He didn't want new accounts (Vercel and Supabase were rejected) but did want regular background sync and a solid phone app.

**Back end**
- A Google Apps Script project owned by Tim, deployed as a web app that runs as Tim.
- A time-driven trigger runs about once an hour. Each run triages Gmail, syncs Google Tasks, checks calendar conflicts and saves the results.
- The Claude API key is stored in Script Properties, so it never sits on a device.
- Gmail drafts only. There is no send code anywhere.

**Data**
- Waiting items, history, settings, inbox triage results and the cached last sync live in a private Google Sheet in Tim's Drive.
- To-dos stay in Google Tasks, events in Google Calendar and drafts in Gmail.

**Front end**
- The existing Next.js app, built as static files (`output: "export"`) and hosted free on GitHub Pages.
- It installs to the home screen as a PWA and works offline from the last sync.

**Sign-in**
- The app signs in with Google Identity Services and sends the ID token with every call.
- Apps Script checks the token and only accepts requests from Tim's own Google account.

**Trade-offs Tim accepted**
- Each call takes roughly a second.
- Google's daily Apps Script quotas apply, which is fine for one user.

## 2026-12-20: Apps Script is optional and switched on later
- Tim asked to build without Apps Script first and switch it on when ready.
- The app now goes through a data-source layer (`src/lib/backend/`). The demo backend is the active one.
- The Apps Script backend implements the same interface and is selected under Settings → Data source once the script exists.
- The app is a static export that runs without any server: offline, installable, and hosted from a sub-folder. It is ready for GitHub Pages whenever Tim wants it online.

## Google connection (2026-12-24)

- Back end is `apps-script/Code.gs`, deployed by Tim in his own account (steps in `apps-script/README.md`).
- **No Google Cloud project or OAuth client.** The web app runs as Tim with access "Anyone"; every request must carry a 64-character private key created by `setup()` and stored in Script Properties. The app gets it from a one-time connect link (Setup tab of the "Daily Desk data" Sheet). `rotateKey()` revokes it. *Guess:* this is simpler than Google Sign-In and safe enough for one person; revisit if more people use it.
- To-do groups = Google Tasks lists (two-way: tick/add in either place).
- Plan today = open to-dos due today or overdue, overdue first (no time estimates until the Claude step).
- Inbox triage is rule-based for now (questions to you, bills/renewals/confirmations, bookings; deliveries and newsletters skipped). Booking dates are guessed from the email and always shown editable before an event is added. Claude replaces the rules and writes reply drafts in the next step.
- Waiting items live in the Sheet. "Check status" looks for a reply in the linked Gmail thread.
- Away days = all-day events with Vacation, Away, OOO, PTO or Holiday in the title.

## Kids, trips and subgroups (2026-12-28)

- 12-hour clock everywhere.
- Kids' days: the all-day events named in Settings → Kids come off the agenda and show as a week strip under the greeting, a tag on each day card and a line in the summary.
- Kids' events: an event whose title has a child's first name gets the child's coloured initial. "Kids this week" on the right of Today groups them by child.
- Names and event titles for kids live only in the device's settings, never in this repo. The demo uses made-up names.
- Trips & stays: a card on the right of Today (chosen over a separate tab); the phone shows a tap-through line under Today. Flights, hotels and all-day "trip" events within 36 hours of each other form one trip. Only the next 31 days are synced for now.
- To-do subgroups: a Google Tasks list named "Home / Garage" is the Garage subgroup of Home.
- YNAB: later, through YNAB's API from the Apps Script with the token in Script properties.
- Inbox actions: on hold.

## Later changes (2026-12-28)

- Removed: Waiting, the assistant bar and assistant settings, "Since last review". No Claude features planned for now.
- To-do groups, subgroups and subtasks are made in Daily Desk and stored in the Sheet ("Groups" and "Todos" tabs). Google Tasks stays flat; new to-dos go in the list matching the group name, else the first list. Existing lists become groups automatically.
- Calendar: weeks run Sunday to Saturday; all-day events sit in their own area at the top of each day, without an "All day" label. No calendar list under the title.
- Trips: a flight out and the flight back home (up to 3 weeks apart) are one trip, named after the destination city (airport code lookup).
- Inbox: Delete moves the whole conversation to Gmail Trash (30 days to restore).
- Save receipt (any inbox email, including the new "All mail" view of the last 14 days): saves attachments that are PDFs/images named like a bill or receipt; if none, the only PDF when the subject is about a bill; otherwise a PDF of the email. Goes to the folder in the RECEIPTS_FOLDER script property (path from My Drive, kept out of this repo). Each email is saved at most once (Sheet tab "Receipts").

## Finances from YNAB (2026-12-29)

- Today has a small Finances card under Trips and Kids, blurred until tapped. It blurs again after a minute, on leaving Today, or when the app goes to the background. The blurred card draws stand-in shapes, not the real figures.
- Finances page: net assets by month with the change underneath, a Sankey of where each month's income went, the next 14 days of scheduled bills and paychecks, and this month against the average of up to three before it. On phones it's under More.
- Net assets = bank accounts, less credit cards, plus investments. Home, mortgage and loans are left out.
- The Apps Script reads YNAB with a token in the YNAB_TOKEN script property (GET requests only). Figures live in the private Sheet and on the devices, never in this repo.
- Data starts January 2027. Each month is saved in the Sheet's "Finances" tab so history survives a Fresh Start; the current month and the two before it are refreshed on every sync, because late imports and categories change them. The first month shows no change.
- Starting balances and balance adjustments aren't counted as income. Money with no category shows as its own striped bar, netted.
- Investment balances are updated by hand in YNAB; the app asks once a month.
- The Sankey goes income → YNAB group (Bills, Needs, Wants, then any other group by itself) → subcategory. Subcategories come from common words in the category name (`SUBS` in `src/lib/finances.ts`), so a new category sorts itself; one that matches nothing shows under its own name. The five biggest subcategories per group are drawn and the rest fold into "Smaller". Savings, money with no category and what's left over aren't spending, so they skip the group step.
- To move a category, fill in "Show under" in the Sheet's "Money groups" tab. It applies to every month, and needs no script or app change. Personal category names stay there, never in this repo.
