import { describe, expect, it } from "vitest";
import { findTrips, route } from "./trips";
import type { Meeting } from "./types";

const ev = (title: string, s: Date, e: Date, extra: Partial<Meeting> = {}): Meeting => ({ id: title, title, start: s.toISOString(), end: e.toISOString(), ...extra });

describe("findTrips", () => {
  const now = new Date(2026, 11, 28, 9);
  it("groups outbound, stay and return into one trip", () => {
    const trips = findTrips(
      [
        ev("Flight to Portland (UA 1234)", new Date(2026, 11, 30, 6, 10), new Date(2026, 11, 30, 9, 25)),
        ev("Stay at Hotel Downtown", new Date(2026, 11, 30, 15), new Date(2027, 0, 3, 11), { location: "Portland, OR" }),
        ev("Flight to Denver (UA 5678)", new Date(2027, 0, 3, 16, 40), new Date(2027, 0, 3, 18, 15)),
        ev("Dentist", new Date(2026, 11, 29, 15), new Date(2026, 11, 29, 16)),
        ev("Team check-in", new Date(2026, 11, 29, 8, 30), new Date(2026, 11, 29, 9)),
        ev("Flight DEN → SEA", new Date(2027, 1, 12, 7, 45), new Date(2027, 1, 12, 10)),
      ],
      now,
    );
    expect(trips).toHaveLength(2);
    expect(trips[0].name).toBe("Portland");
    expect(trips[0].legs.map((l) => l.kind)).toEqual(["flight", "stay", "flight"]);
    expect(trips[1].name).toBe("Seattle");
  });
  it("reads routes", () => {
    expect(route("Flight DEN -> PDX")).toBe("DEN → PDX");
    expect(route("Flight to Portland")).toBeNull();
  });
  it("pairs a flight out with the flight home, days apart, and names it by city", () => {
    const trips = findTrips(
      [
        ev("AS123 DEN → PDX (Alaska)", new Date(2027, 0, 10, 8), new Date(2027, 0, 10, 10)),
        ev("Dinner with friends", new Date(2027, 0, 11, 19), new Date(2027, 0, 11, 21)),
        ev("AS456 PDX → DEN (Alaska)", new Date(2027, 0, 14, 17), new Date(2027, 0, 14, 20)),
        ev("WN9 DEN → PHX", new Date(2027, 0, 20, 9), new Date(2027, 0, 20, 11)),
      ],
      now,
    );
    expect(trips.map((t) => t.name)).toEqual(["Portland", "Phoenix"]);
    expect(trips[0].legs).toHaveLength(2);
  });
});
