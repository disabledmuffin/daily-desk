import { describe, expect, it } from "vitest";
import { custodyOn, custodySummary, kidOf } from "./family";
import type { Family, Meeting } from "./types";

const f: Family = { kids: ["Ava", "Ben"], withYou: "My Kids", withOther: "Jordan Kids", otherName: "Jordan" };
const ev = (title: string, s: Date, e: Date, allDay = false): Meeting => ({ id: title + +s, title, start: s.toISOString(), end: e.toISOString(), allDay });

describe("family", () => {
  it("reads custody all-day events", () => {
    const m = [ev("My Kids", new Date(2026, 11, 28), new Date(2026, 11, 31), true), ev("jordan kids", new Date(2026, 11, 31), new Date(2027, 0, 4), true)];
    expect(custodyOn(m, new Date(2026, 11, 30, 12), f)).toBe("you");
    expect(custodyOn(m, new Date(2026, 11, 31, 9), f)).toBe("other");
    expect(custodyOn(m, new Date(2027, 0, 5), f)).toBeNull();
  });
  it("spots a child's event and strips the name", () => {
    expect(kidOf(ev("Ava Dentist", new Date(), new Date()), f)).toMatchObject({ name: "Ava", title: "Dentist" });
    expect(kidOf(ev("Ben's basketball practice", new Date(), new Date()), f)?.title).toBe("Basketball practice");
    expect(kidOf(ev("Avalanche game", new Date(), new Date()), f)).toBeNull();
  });
  it("summarises the week", () => {
    const d = (n: number) => new Date(2026, 11, 28 + n);
    const days = [0, 1, 2, 3, 4].map((n) => ({ day: d(n), who: n < 3 ? ("you" as const) : ("other" as const) }));
    expect(custodySummary(days, "Jordan")).toMatch(/^Kids are with you through \w+, with Jordan from \w+\.$/);
  });
});
