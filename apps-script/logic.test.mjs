// Tests the pure helpers in Code.gs by loading the file into a sandbox.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const ctx = {};
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("./Code.gs", import.meta.url), "utf8"), ctx);
const { classifyEmail, awayDays, buildPlan, displayName, guessEvent, applyTodoMeta, groupLabel, pickReceiptAttachments, safeName } = ctx;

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
