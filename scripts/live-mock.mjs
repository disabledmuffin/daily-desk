// End-to-end check of the Google (Apps Script) data source against a fake
// Apps Script: connect by pasting a link, sync, then tick a to-do and add an
// event, and check the right requests reach the script. Exits non-zero on failure.
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL || "http://localhost:3000";
const SCRIPT = "https://script.google.com/macros/s/FAKE/exec";
const KEY = "k".repeat(64);
const day = (n, h = 0, m = 0) => { const d = new Date(); d.setHours(h, m, 0, 0); d.setDate(d.getDate() + n); return d; };
const iso = (d) => d.toISOString();
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const snapshot = {
  syncedAt: new Date().toISOString(),
  calendars: ["tim@gmail.com", "Family"],
  calendarColors: { "tim@gmail.com": "#3F51B5", Family: "#E67C73" },
  meetings: [
    { id: "e1", title: "Dentist", start: iso(day(0, 15)), end: iso(day(0, 16)), calendar: "tim@gmail.com" },
    { id: "e2", title: "Mom's birthday", start: iso(day(1)), end: iso(day(2)), calendar: "Family", allDay: true },
  ],
  awayDays: [],
  inbox: [
    { id: "g1", threadId: "t1", from: "Delta", subject: "Your flight itinerary", receivedAt: iso(day(0, 8)), kind: "event", needed: "Looks like a booking.", reason: "Mentions a booking", link: "https://mail.google.com/mail/u/0/#all/t1", suggestedEvent: { title: "Flight to Denver", start: iso(day(3, 9)), end: iso(day(3, 10)), guessed: true } },
    { id: "g2", threadId: "t2", from: "Jo", subject: "Brunch?", receivedAt: iso(day(0, 9)), kind: "reply", needed: "Saturday or Sunday?", reason: "A direct question", draft: "" },
  ],
  inboxStatus: {},
  recent: [{ id: "g9", threadId: "t9", from: "Clinic", subject: "Visit receipt", receivedAt: iso(day(0, 7)), attachments: 1 }],
  receipts: {},
  todoGroups: ["My Tasks", "Home"],
  todos: [
    { id: "L1:T1", title: "Pay water bill", group: "My Tasks", due: ymd(day(-2)), done: false },
    { id: "L2:T2", title: "Fix porch light", group: "Home", done: false },
  ],
  waiting: [],
  plan: [{ id: "L1:T1", title: "Pay water bill", estimateMin: 0, reason: "Overdue · My Tasks", done: false }],
  review: { newMatters: 2, resolved: 0, awaitingReply: 0 },
  // The first month after a Fresh Start: one bar, no change yet, overspent, one category unsorted.
  finances: {
    status: "ok", asOf: new Date().toISOString(), net: 51234, bank: 2000, cards: -766, investments: 50000, investmentsUpdated: null,
    months: [{ month: "2027-01", net: 51234, income: [{ name: "Paycheck", amount: 3000 }], out: [{ name: "Rent", amount: 2800, group: "Bills" }, { name: "Groceries & Supplies", amount: 700, group: "Needs" }, { name: "No category", amount: 90, kind: "unsorted" }], toSort: 2 }],
    upcoming: [{ date: ymd(day(2)), name: "Rent", amount: -2800 }],
  },
};

const calls = [];
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/opt/pw-browsers/chromium" });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
await p.route(SCRIPT, async (route) => {
  const body = JSON.parse(route.request().postData() || "{}");
  calls.push(body);
  if (body.key !== KEY) return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false, error: "Not authorised" }) });
  const data = body.action === "sync" ? snapshot : body.action === "saveReceipt" ? { files: ["2026-12-28 Invoice.pdf"], already: false } : undefined;
  await route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true, data }) });
});

const payload = Buffer.from(JSON.stringify({ u: SCRIPT, k: KEY })).toString("base64url");
const fail = (msg) => { console.error("FAIL:", msg); process.exitCode = 1; };

await p.goto(base + "/settings/");
await p.getByLabel(/Paste your connect link/).fill("nonsense");
await p.getByRole("button", { name: "Connect" }).click();
if (!(await p.getByText(/doesn’t look like a Daily Desk connect link/).isVisible())) fail("bad link not rejected");
const devPayload = Buffer.from(JSON.stringify({ u: SCRIPT.replace(/exec$/, "dev"), k: KEY })).toString("base64url");
await p.getByLabel(/Paste your connect link/).fill(`${base}/settings/?connect=${devPayload}`);
await p.getByRole("button", { name: "Connect" }).click();
if (!(await p.getByText(/ends in \/dev/).isVisible())) fail("/dev link not explained");
await p.getByLabel(/Paste your connect link/).fill(`${base}/settings/?connect=${payload}`);
await p.getByRole("button", { name: "Connect" }).click();
await p.getByText("Last synced").waitFor();
if (!calls.some((c) => c.action === "sync" && c.key === KEY)) fail("no sync call");
if (calls.some((c) => c.action === "sync" && c.force)) fail("background sync should use the cache");
await p.getByRole("button", { name: "Sync now" }).click();
await p.waitForTimeout(500);
if (!calls.some((c) => c.action === "sync" && c.force === true)) fail("Sync now did not skip the cache");

await p.goto(base + "/");
await p.getByText("Dentist").first().waitFor();
if (!(await p.getByText("Pay water bill").first().isVisible())) fail("plan missing overdue to-do");
await p.getByText("Pay water bill").first().click(); // tick plan item → Google Tasks
await p.waitForTimeout(300);
const tick = calls.find((c) => c.action === "apply" && c.op?.type === "updateTodo");
if (!tick || tick.op.id !== "L1:T1" || tick.op.patch.done !== true) fail("tick did not reach Google Tasks: " + JSON.stringify(tick));
await p.screenshot({ path: "/tmp/live-today.png", fullPage: true });

if (await p.getByText("$51,234").count()) fail("amounts are in the page while blurred");
if (!(await p.getByText(/update your investment balances/).isVisible())) fail("investment reminder missing");
await p.getByRole("button", { name: "Show finances" }).click();
if (!(await p.getByText("$51,234").isVisible())) fail("amounts not shown after a click");
await p.getByRole("link", { name: /See all finances/ }).click();
await p.getByText("Where my income went").waitFor();
await p.getByText("From balances").first().waitFor();
if (!(await p.getByText(/Starts in February/).isVisible())) fail("first month should explain the missing change");
await p.screenshot({ path: "/tmp/live-finances.png", fullPage: true });
await p.getByRole("button", { name: "Hide amounts" }).click();
if (await p.getByText("$51,234").count()) fail("Hide amounts left amounts in the page");
await p.goto(base + "/");
if (!(await p.getByRole("button", { name: "Show finances" }).isVisible())) fail("card not blurred again after leaving Today");

await p.goto(base + "/inbox/");
await p.screenshot({ path: "/tmp/live-inbox.png", fullPage: true });
if (!(await p.getByRole("link", { name: /Open in Gmail/ }).first().isVisible())) fail("Gmail link missing");
await p.getByRole("button", { name: /Add to calendar/ }).click();
await p.screenshot({ path: "/tmp/live-event.png" });
if (!(await p.getByText(/couldn’t read the exact date/).isVisible())) fail("guess warning missing");
await p.locator("#ev-title-g1").fill("Flight DEN → SFO");
await p.getByRole("button", { name: "Add event" }).click();
await p.waitForTimeout(300);
const ev = calls.find((c) => c.op?.type === "addEvent");
if (!ev || ev.op.event.title !== "Flight DEN → SFO") fail("addEvent wrong: " + JSON.stringify(ev));
if (!(await p.getByRole("button", { name: /Draft reply/ }).isVisible())) fail("draft button missing for empty draft");

await p.getByRole("radio", { name: "All mail" }).click();
await p.getByRole("button", { name: /Save receipt/ }).click();
await p.getByText("Saved", { exact: true }).waitFor();
const rc = calls.filter((c) => c.action === "saveReceipt");
if (rc.length !== 1 || rc[0].messageId !== "g9") fail("saveReceipt call wrong: " + JSON.stringify(rc));

await p.goto(base + "/calendar/");
await p.getByText("Mom's birthday").first().waitFor();

if (calls.some((c) => /send/i.test(JSON.stringify(c.op ?? {})))) fail("something tried to send");
await p.goto(base + "/settings/");
await p.getByRole("button", { name: "Switch to demo" }).click();
await p.getByText("Paste your connect link", { exact: false }).waitFor();

if (errs.length) fail("page errors: " + errs.join("; "));
console.log(`calls: ${calls.map((c) => c.action + (c.op ? ":" + c.op.type : "")).join(", ")}`);
console.log(process.exitCode ? "LIVE MOCK FAILED" : "LIVE MOCK OK");
await b.close();
