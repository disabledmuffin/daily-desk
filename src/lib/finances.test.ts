import { describe, expect, it } from "vitest";
import { againstUsual, axisTicks, changes, compactSigned, flowOf, investmentsDue, signed, usd, type FinanceData, type FinanceMonth } from "./finances";

const month = (p: Partial<FinanceMonth>): FinanceMonth => ({ month: "2027-01", net: 0, income: [], out: [], toSort: 0, ...p });

describe("flowOf", () => {
  it("balances, folds small categories and ends with what's left", () => {
    const out = Array.from({ length: 10 }, (_, i) => ({ name: `C${i}`, amount: 100 - i }));
    const f = flowOf(month({ income: [{ name: "Pay", amount: 2000 }], out: [...out, { name: "Savings", amount: 50, kind: "saved" }, { name: "No category", amount: 20, kind: "unsorted" }] }));
    expect(f.targets.map((t) => t.name)).toEqual(["C0", "C1", "C2", "C3", "C4", "C5", "C6", "Other (3)", "No category", "Savings", "Left over"]);
    expect(f.total).toBe(2000);
  });
  it("shows overspending as money from balances", () => {
    const f = flowOf(month({ income: [{ name: "Pay", amount: 100 }], out: [{ name: "Food", amount: 140.5 }] }));
    expect(f.sources).toEqual([{ name: "Pay", amount: 100, kind: "in" }, { name: "From balances", amount: 40.5, kind: "drawn" }]);
    expect(f.targets).toHaveLength(1);
  });
});

it("changes start in the second month", () => {
  expect(changes([month({ net: 10 }), month({ net: 25 }), month({ net: 5 })])).toEqual([null, 15, -20]);
});

it("compares this month with the average before it", () => {
  const m = (a: number) => month({ out: [{ name: "Food", amount: a }] });
  expect(againstUsual([m(100), m(200), m(90)])).toEqual([{ name: "Food", amount: 90, usual: 150 }]);
  expect(againstUsual([m(90)])[0].usual).toBeNull();
});

it("asks for investment balances once a month", () => {
  const f = { investments: 5, investmentsUpdated: "2027-01-30" } as FinanceData;
  expect(investmentsDue(f, new Date(2027, 0, 31))).toBe(false);
  expect(investmentsDue(f, new Date(2027, 1, 1))).toBe(true);
  expect(investmentsDue({ ...f, investmentsUpdated: null }, new Date(2027, 0, 1))).toBe(true);
});

it("formats money", () => {
  expect([usd(-1234.4), signed(50), compactSigned(-1700), compactSigned(950)]).toEqual(["−$1,234", "+$50", "−1.7K", "+950"]);
});

it("picks round axis steps", () => {
  expect(axisTicks(0, 209000)).toEqual([0, 100000, 200000, 300000]);
  expect(axisTicks(-500, 900)[0]).toBeLessThanOrEqual(-500);
});
