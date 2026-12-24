import { describe, expect, it } from "vitest";
import { parseTodo } from "./parse-todo";

const now = new Date(2026, 11, 19, 10); // Saturday

describe("parseTodo", () => {
  it("reads a weekday and guesses the group", () => {
    expect(parseTodo("Call mom Sunday", now)).toEqual({ title: "Call mom", group: "Family", due: "2026-12-20" });
  });
  it("handles 'remind me to', 'by' and month dates in the next year", () => {
    expect(parseTodo("Remind me to renew passport by March 3", now)).toEqual({ title: "Renew passport", group: "Errands", due: "2027-03-03" });
  });
  it("respects an explicit group", () => {
    expect(parseTodo("clean the gutters tomorrow in Money", now)).toEqual({ title: "Clean the gutters", group: "Money", due: "2026-12-20" });
  });
  it("works without a date", () => {
    expect(parseTodo("pay the water bill", now)).toEqual({ title: "Pay the water bill", group: "Money", due: undefined });
  });
  it("same weekday means next week", () => {
    expect(parseTodo("gym saturday", now)?.due).toBe("2026-12-26");
  });
  it("returns null for empty input", () => {
    expect(parseTodo("   ", now)).toBeNull();
  });
});
