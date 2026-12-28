import { describe, expect, it } from "vitest";
import { atTime, formatDuration, formatClock, greeting, meetingsOn } from "./time";
import type { Meeting } from "./types";

const day = new Date(2026, 11, 20); // a Sunday: weekends are ordinary days
const mk = (id: string, s: string, e: string, d = day): Meeting => ({
  id,
  title: id,
  start: atTime(d, s).toISOString(),
  end: atTime(d, e).toISOString(),
});

describe("formatting", () => {
  it("formats durations", () => {
    expect(formatDuration(165)).toBe("2h 45m");
    expect(formatDuration(120)).toBe("2h");
    expect(formatDuration(30)).toBe("30m");
  });
  it("greets by time of day", () => {
    expect(greeting(atTime(day, "07:00"))).toBe("Good morning.");
    expect(greeting(atTime(day, "13:00"))).toBe("Good afternoon.");
    expect(greeting(atTime(day, "19:00"))).toBe("Good evening.");
  });
});


describe("meetingsOn", () => {
  it("returns one day's events in time order, weekends included", () => {
    const list = meetingsOn([mk("b", "15:00", "16:00"), mk("a", "09:00", "10:00"), mk("x", "09:00", "10:00", new Date(2026, 11, 21))], day);
    expect(list.map((m) => m.id)).toEqual(["a", "b"]);
  });
});

describe("formatClock", () => {
  it("uses a 12-hour clock", () => {
    const day = new Date(2026, 11, 28);
    expect(formatClock(atTime(day, "00:05"))).toBe("12:05 AM");
    expect(formatClock(atTime(day, "09:30"))).toBe("9:30 AM");
    expect(formatClock(atTime(day, "12:00"))).toBe("12:00 PM");
    expect(formatClock(atTime(day, "15:45"))).toBe("3:45 PM");
  });
});
