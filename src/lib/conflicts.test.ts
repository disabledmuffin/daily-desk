import { describe, expect, it } from "vitest";
import { findConflicts } from "./conflicts";
import { atTime } from "./time";
import type { Meeting } from "./types";

const day = new Date(2026, 11, 21);
const mk = (id: string, s: string, e: string, d = day): Meeting => ({ id, title: id, start: atTime(d, s).toISOString(), end: atTime(d, e).toISOString() });

describe("findConflicts", () => {
  it("flags overlapping events but not back-to-back ones", () => {
    const c = findConflicts([mk("a", "15:00", "15:30"), mk("b", "15:15", "16:00"), mk("c", "16:00", "17:00")], () => false);
    expect(c.map((x) => x.kind)).toEqual(["clash"]);
    expect(c[0].text).toContain("“a”");
  });
  it("flags events on away days", () => {
    const away = new Date(2026, 11, 24);
    const c = findConflicts([mk("club", "19:00", "20:00", away)], (d) => d.getDate() === 24);
    expect(c).toHaveLength(1);
    expect(c[0].kind).toBe("away");
  });
});
