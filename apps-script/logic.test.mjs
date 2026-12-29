// Tests the pure helpers in Code.gs by loading the file into a sandbox.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const ctx = {};
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("./Code.gs", import.meta.url), "utf8"), ctx);
const { classifyEmail, awayDays, buildPlan, displayName, guessEvent, applyTodoMeta, groupLabel, pickReceiptAttachments, safeName, pickPlan, financeMonths, financeTotals, netAtEndOf, financeFlow, categoryGroups, upcomingMoney, investmentsUpdated } = ctx;

const base = { me: "tim@example.com", to: "tim@example.com", lastFromMe: false, important: false };
const plain = (v) => JSON.parse(JSON.stringify(v));

describe("classifyEmail", () => {
  it("flags a direct question from a person", () => {
    const r = classifyEmail({ ...base, from: "Jo <jo@x.com>", subject: "Brunch?", body: "Hey! Does Saturday or Sunday work better for you?" });
    expect(r.kind).toBe("reply");
    expect(r.needed).toBe("Hey! Does Saturday or Sunday work better for you?".slice(5));
  });
  it("skips threads you already replied to", () => {
    expect(classifyEmail({ ...base, lastFromMe: true, from: "Jo <jo@x.com>", subject: "Brunch?", body: "Saturday?" })).toBeNull();
  });
  it("skips delivery updates", () => {
    expect(classifyEmail({ ...base, from: "Amazon <ship@amazon.com>", subject: "Your package has shipped", body: "Track your package" })).toBeNull();
  });
  it("spots bookings and bills", () => {
    expect(classifyEmail({ ...base, from: "Delta <noreply@delta.com>", subject: "Your flight itinerary", body: "Confirmation number ABC" }).kind).toBe("event");
    expect(classifyEmail({ ...base, from: "Xcel <noreply@xcel.com>", subject: "Your bill is ready", body: "Your payment is due Jan 5." }).kind).toBe("action");
  });
  it("never offers a reply on automated bank or store emails", () => {
    expect(classifyEmail({ ...base, from: "Citi <alerts@citi.com>", subject: "Your payment confirmation", body: "We received your payment. Have questions? Call us. Unsubscribe" })).toBeNull();
    expect(classifyEmail({ ...base, from: "Bank <alerts@bank.com>", subject: "You've scheduled a payment", body: "Sign in at https://bank.com/auth/login/ulink?x=1 to review." })?.kind).not.toBe("reply");
  });
  it("ignores newsletters asking rhetorical questions", () => {
    expect(classifyEmail({ ...base, from: "News <newsletter@site.com>", subject: "Weekly", body: "Ready for 2027?" })).toBeNull();
  });
});

describe("awayDays", () => {
  it("expands all-day away events (end exclusive)", () => {
    const out = awayDays([{ title: "Vacation", start: new Date(2026, 11, 24), end: new Date(2026, 11, 27) }, { title: "Birthday", start: new Date(2026, 11, 28), end: new Date(2026, 11, 29) }]);
    expect(plain(out)).toEqual(["2026-12-24", "2026-12-25", "2026-12-26"]);
  });
});

describe("buildPlan", () => {
  it("lists to-dos due today or overdue, overdue first", () => {
    const plan = buildPlan(
      [
        { id: "a", title: "Today", group: "Home", due: "2026-12-24", done: false },
        { id: "b", title: "Late", group: "Money", due: "2026-12-20", done: false },
        { id: "c", title: "Later", group: "Home", due: "2026-12-30", done: false },
        { id: "d", title: "No date", group: "Home", done: false },
      ],
      "2026-12-24",
    );
    expect(plain(plan.map((p) => p.id))).toEqual(["b", "a"]);
    expect(plan[0].reason).toContain("Overdue");
  });
});

describe("displayName", () => {
  it("pulls the name out of a From header", () => {
    expect(displayName('"Jo Martinez" <jo@x.com>')).toBe("Jo Martinez");
    expect(displayName("<jo@x.com>")).toBe("jo@x.com");
  });
});

describe("guessEvent", () => {
  const now = new Date(2026, 11, 24, 10);
  it("finds a future date and time", () => {
    const e = guessEvent("Your appointment is confirmed", "See you on January 12 at 3:30 PM at Main St Dental.", now);
    expect(new Date(e.start).getTime()).toBe(new Date(2027, 0, 12, 15, 30).getTime());
    expect(e.guessed).toBe(false);
  });
  it("falls back to tomorrow 9 AM and says it guessed", () => {
    const e = guessEvent("Hotel booking", "Thanks for booking with us.", now);
    expect(new Date(e.start).getTime()).toBe(new Date(2026, 11, 25, 9).getTime());
    expect(e.guessed).toBe(true);
  });
});

describe("to-do structure", () => {
  it("overlays groups and subtasks from the Sheet", () => {
    const todos = [{ id: "L:1", title: "Garage", group: "My Tasks" }, { id: "L:2", title: "Hooks", group: "My Tasks" }];
    const out = applyTodoMeta(todos, { "L:2": { groupId: "g1", parentId: "L:1" }, "L:1": { groupId: "", parentId: "L:404" } });
    expect(plain(out)).toEqual([{ id: "L:1", title: "Garage", group: "My Tasks" }, { id: "L:2", title: "Hooks", group: "g1", parentId: "L:1" }]);
  });
  it("labels subgroups with their parent", () => {
    const groups = [{ id: "Home", name: "Home" }, { id: "g1", name: "Garage", parentId: "Home" }];
    expect(groupLabel(groups, "g1")).toBe("Home › Garage");
    expect(groupLabel(groups, "Home")).toBe("Home");
  });
});

describe("pickReceiptAttachments", () => {
  const pdf = (name, size = 50000) => ({ name, type: "application/pdf", size });
  it("takes attachments named like a receipt or bill", () => {
    expect(plain(pickReceiptAttachments([{ name: "logo.png", type: "image/png", size: 900 }, pdf("Invoice-1042.pdf"), pdf("terms.pdf")], "Thanks"))).toEqual([1]);
  });
  it("takes the only PDF when the subject is about a bill", () => {
    expect(plain(pickReceiptAttachments([pdf("scan_0012.pdf")], "Your statement is ready"))).toEqual([0]);
  });
  it("falls back to the email when nothing fits", () => {
    expect(plain(pickReceiptAttachments([pdf("a.pdf"), pdf("b.pdf")], "Your statement"))).toEqual([]);
    expect(plain(pickReceiptAttachments([], "Receipt for your order"))).toEqual([]);
  });
  it("makes safe file names", () => {
    expect(safeName('2026-12-28 Re: Bill / "Dec"')).toBe("2026-12-28 Re- Bill - -Dec-");
  });
});

describe("finances", () => {
  const accounts = [
    { id: "chk", type: "checking", on_budget: true, balance: 5000000 },
    { id: "card", type: "creditCard", on_budget: true, balance: -1200500 },
    { id: "ira", type: "otherAsset", on_budget: false, balance: 90000000, last_reconciled_at: "2027-01-03T10:00:00Z" },
    { id: "home", type: "mortgage", on_budget: false, balance: -200000000 },
  ];
  const tx = (date, amount, category_name, extra = {}) => ({ date, amount, category_name, account_id: "chk", payee_name: "Shop", ...extra });

  it("adds bank and investments, takes off cards, and leaves out loans", () => {
    expect(plain(financeTotals(accounts))).toEqual({ net: 93799.5, bank: 5000, cards: -1200.5, investments: 90000 });
  });
  it("works back to a month's closing net assets", () => {
    const txs = [tx("2027-01-30", -100000, "Food"), tx("2027-02-02", -250000, "Food"), tx("2027-02-03", 1000000, null, { account_id: "home" })];
    expect(netAtEndOf("2027-01", 1000, accounts, txs)).toBe(1250);
  });
  it("picks the plan a Fresh Start left in use", () => {
    const plans = [{ id: "a", name: "Plan (Archived on 1/1/2027)", last_modified_on: "2027-01-09" }, { id: "b", name: "Plan", last_modified_on: "2027-01-02" }];
    expect(pickPlan(plans, "").id).toBe("b");
    expect(pickPlan(plans, "nope")).toBeNull();
  });
  it("starts in January and refreshes the two months before", () => {
    expect(plain(financeMonths("2026-12-29", "2027-01", "2026-05"))).toEqual([]);
    expect(plain(financeMonths("2027-02-10", "2027-01", "2027-01"))).toEqual(["2027-01", "2027-02"]);
    expect(plain(financeMonths("2028-01-10", "2027-01", "2027-01"))).toEqual(["2027-11", "2027-12", "2028-01"]);
  });
  it("splits a month into income, spending, savings and unsorted", () => {
    const inflow = "Inflow: Ready to Assign";
    const f = financeFlow(
      [
        tx("2027-01-01", 7000000, inflow, { payee_name: "Starting Balance" }),
        tx("2027-01-15", 4000000, inflow, { payee_name: "Paycheck" }),
        tx("2027-01-16", -900000, "Split", { subtransactions: [{ amount: -600000, category_name: "🛒 Groceries" }, { amount: -300000, category_name: "Kids" }] }),
        tx("2027-01-17", -80000, "Savings"),
        tx("2027-01-18", 50000, "Medical"),
        tx("2027-01-19", -500000, null, { transfer_account_id: "card" }),
        tx("2027-01-20", -300000, "Uncategorized"),
        tx("2027-01-20", 300000, "Uncategorized", { account_id: "card" }),
        tx("2027-01-21", -40000, "Uncategorized"),
        tx("2027-01-22", 999000, "Uncategorized", { account_id: "ira" }),
        tx("2027-02-01", -10000, "Groceries"),
        tx("2027-01-23", -10000, "Groceries", { deleted: true }),
      ],
      accounts,
      "2027-01",
    );
    expect(plain(f)).toEqual({
      income: [{ name: "Paycheck", amount: 4000 }, { name: "Refunds", amount: 50 }],
      out: [{ name: "Groceries", amount: 600 }, { name: "Kids", amount: 300 }, { name: "Savings", amount: 80, kind: "saved" }, { name: "No category", amount: 40, kind: "unsorted" }],
      toSort: 3,
    });
  });
  it("keeps each category's YNAB group", () => {
    const groups = categoryGroups([
      { name: "🧾 Bills", categories: [{ id: "r", name: "🏠 Rent" }] },
      { name: "Hidden Categories", categories: [{ id: "h", name: "Old" }] },
      { name: "Credit Card Payments", categories: [{ id: "c", name: "Card" }] },
    ]);
    expect(plain(groups)).toEqual({ r: { group: "Bills", name: "Rent" }, h: { group: "", name: "Old" } });
    const f = financeFlow([tx("2027-01-05", -900000, "🏠 Rent", { category_id: "r" }), tx("2027-01-06", -5000, "Old", { category_id: "h" })], accounts, "2027-01", groups);
    expect(plain(f.out)).toEqual([{ name: "Rent", amount: 900, group: "Bills" }, { name: "Old", amount: 5 }]);
  });
  it("lists bills and paychecks in the next 14 days", () => {
    const s = (date_next, amount, extra) => ({ date_next, amount, account_id: "chk", frequency: "monthly", payee_name: "ZELLE 123", ...extra });
    const up = upcomingMoney(
      [s("2027-01-15", 4500000, { payee_name: "Paycheck", category_name: "Inflow: Ready to Assign" }), s("2027-01-07", -50000, { frequency: "weekly", category_name: "Sitter" }), s("2027-01-06", -1000000, { memo: "Mortgage (paid early)" }), s("2027-02-01", -1, {}), s("2027-01-08", -1, { transfer_account_id: "card" })],
      accounts,
      "2027-01-05",
      14,
    );
    expect(plain(up).map((u) => `${u.date} ${u.name} ${u.amount}`)).toEqual(["2027-01-06 Mortgage -1000", "2027-01-07 Sitter -50", "2027-01-14 Sitter -50", "2027-01-15 Paycheck 4500"]);
  });
  it("knows when investments were last updated", () => {
    expect(investmentsUpdated(accounts, [])).toBe("2027-01-03");
    expect(investmentsUpdated(accounts, [tx("2027-02-02", 5, null, { account_id: "ira", payee_name: "Reconciliation Balance Adjustment" })])).toBe("2027-02-02");
    expect(investmentsUpdated([{ ...accounts[2], last_reconciled_at: null }], [])).toBeNull();
  });
});

describe("readFinances_ with stand-in Google services", () => {
  const makeTab = (rows) => ({
    getLastRow: () => rows.length,
    getDataRange: () => ({ getValues: () => rows.map((r) => [...r]) }),
    getRange: (r, c, n, w) => ({
      getDisplayValues: () => rows.slice(r - 1, r - 1 + n).map((x) => x.slice(c - 1, c - 1 + w).map(String)),
      setValues: (v) => v.forEach((row, i) => (rows[r - 1 + i] = [...row])),
      setFontWeight() {},
    }),
    appendRow: (r) => rows.push([...r]),
  });
  const rows = [["month", "planId", "netAssets", "detail", "updatedAt"]];
  const groupRows = [["YNAB group", "Category", "Show under"]];
  const tabs = { Finances: makeTab(rows), "Money groups": makeTab(groupRows) };
  let categories = [{ id: "f", name: "Food" }];
  const requests = [];
  let plan = "old";
  let code = 200;
  let props = {};
  const tx = (date, amount, category_name, payee_name = "Shop") => ({ date, amount, category_name, payee_name, account_id: "chk", subtransactions: [] });
  const txs = { old: [tx("2027-01-05", 3000000, "Inflow: Ready to Assign", "Paycheck"), { ...tx("2027-02-02", -500000, "Food"), category_id: "f" }], new: [tx("2027-02-10", 2500000, "Inflow: Ready to Assign", "Starting Balance")] };
  const reply = (url) => {
    if (url.endsWith("/plans")) return { plans: [{ id: plan, name: "Plan", last_modified_on: "x", first_month: plan === "old" ? "2027-01-01" : "2027-02-01" }] };
    if (url.endsWith("/accounts")) return { accounts: [{ id: "chk", type: "checking", on_budget: true, balance: 2500000 }] };
    if (url.endsWith("/categories")) return { category_groups: [{ name: "Needs", categories }] };
    if (url.endsWith("/scheduled_transactions")) return { scheduled_transactions: [] };
    return { transactions: txs[plan] };
  };
  Object.assign(ctx, {
    console: { error() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null }) },
    UrlFetchApp: { fetchAll: (rs) => rs.map((r) => (requests.push(r), { getResponseCode: () => code, getContentText: () => JSON.stringify({ data: reply(r.url) }) })) },
  });
  const ss = { getSheetByName: (n) => tabs[n] };
  const sync = (d, last) => plain(ctx.readFinances_(ss, d, last));

  it("is off without a token, and makes no requests", () => {
    expect(sync(new Date(2027, 1, 3))).toEqual({ status: "off" });
    expect(requests).toHaveLength(0);
  });
  it("reads balances and months, only ever with GET", () => {
    props = { YNAB_TOKEN: "secret-token" };
    const f = sync(new Date(2027, 1, 3));
    expect(f.net).toBe(2500);
    expect(f.months.map((m) => [m.month, m.net])).toEqual([["2027-01", 3000], ["2027-02", 2500]]);
    expect(requests.every((r) => r.method === "get")).toBe(true);
    expect(JSON.stringify(f)).not.toContain("secret-token");
    expect(JSON.stringify(rows)).not.toContain("secret-token");
  });
  it("lists new categories in the Sheet once, and uses what you type there", () => {
    expect(groupRows.slice(1)).toEqual([["Needs", "Food", ""]]);
    groupRows[1][2] = "Eating";
    categories = [...categories, { id: "n", name: "New thing" }];
    const f = sync(new Date(2027, 1, 3));
    expect(groupRows.slice(1)).toEqual([["Needs", "Food", "Eating"], ["Needs", "New thing", ""]]);
    expect(f.months[1].out).toEqual([{ name: "Food", amount: 500, group: "Needs", sub: "Eating" }]);
    expect(JSON.stringify(rows)).not.toContain("Eating");
  });
  it("shows balances but no months before January 2027", () => {
    const f = sync(new Date(2026, 11, 29));
    expect(f.net).toBe(2500);
    expect(rows).toHaveLength(3);
  });
  it("keeps earlier months after another Fresh Start", () => {
    plan = "new";
    const f = sync(new Date(2027, 1, 12));
    expect(f.months.map((m) => [m.month, m.net, m.income.length])).toEqual([["2027-01", 3000, 1], ["2027-02", 2500, 0]]);
    expect(rows).toHaveLength(3);
  });
  it("keeps the last good figures when YNAB fails", () => {
    code = 401;
    const last = { status: "ok", net: 1 };
    expect(sync(new Date(2027, 1, 13), last)).toMatchObject({ status: "ok", net: 1, error: expect.stringContaining("access token") });
    expect(sync(new Date(2027, 1, 13)).status).toBe("error");
  });
});
