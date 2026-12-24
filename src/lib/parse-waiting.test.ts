import { describe, expect, it } from "vitest";
import { parseWaiting } from "./parse-waiting";

const now = new Date(2026, 11, 19, 10);

describe("parseWaiting", () => {
  it("reads who, what and when", () => {
    expect(parseWaiting("Waiting on Sam for the concert tickets by Friday", now)).toEqual({ who: "Sam", what: "The concert tickets", expectedBy: "2026-12-25" });
  });
  it("works without a date", () => {
    expect(parseWaiting("the landlord to send the lease", now)).toEqual({ who: "the landlord", what: "The lease", expectedBy: undefined });
  });
  it("returns null when it can't tell who", () => {
    expect(parseWaiting("stuff", now)).toBeNull();
  });
});
