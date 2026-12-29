import { describe, expect, it } from "vitest";
import { againstUsual, axisTicks, changes, compactSigned, flowOf, investmentsDue, signed, subOf, usd, type FinanceData, type FinanceMonth } from "./finances";

const month = (p: Partial<FinanceMonth>): FinanceMonth => ({ month: "2027-01", net: 0, income: [], out: [], toSort: 0, ...p });

describe("flowOf", () => {
  const line = (group: string | undefined, name: string, amount: number, extra = {}) => ({ group, name, amount, ...extra });
  it("goes from groups to subcategories and always balances", () => {
    const f = flowOf(month({
      income: [{ name: "Pay", amount: 2000 }],
      out: [line("Wants", "Games", 40), line("Bills", "Car insurance", 90), line("Goals", "New roof", 30), line("Bills", "Life insurance", 70), line("Bills", "Rent", 900), { name: "Savings", amount: 50, kind: "saved", group: "Needs" }, { name: "No category", amount: 20, kind: "unsorted" }],
    }));
    expect(f.groups.map((g) => [g.name, g.amount, g.subs.map((s) => `${s.name} ${s.amount}`)])).toEqual([
      ["Bills", 1060, ["Housing 900", "Insurance 160"]],
      ["Wants", 40, ["Fun 40"]],
      ["Goals", 30, ["New roof 30"]], // a new YNAB group and an unknown category still show
    ]);
    expect(f.rest.map((l) => `${l.name} ${l.amount}`)).toEqual(["No category 20", "Savings 50", "Left over 800"]);
    expect(f.total).toBe(2000);
  });
  it("folds the smallest subcategories without losing any money", () => {
    const m = month({ out: ["A", "B", "C", "D", "E", "F", "G"].map((n, i) => line("Bills", n, 100 - i)) });
    expect(flowOf(m).groups[0].subs.map((s) => s.name)).toEqual(["A", "B", "C", "D", "Smaller (3)"]);
    expect(flowOf(m).total).toBe(flowOf(m, Infinity).total);
  });
  it("shows overspending as money from balances, and spending with no group", () => {
    const f = flowOf(month({ income: [{ name: "Pay", amount: 100 }], out: [{ name: "Food", amount: 140.5 }] }));
    expect(f.sources).toEqual([{ name: "Pay", amount: 100, kind: "in" }, { name: "From balances", amount: 40.5, kind: "drawn" }]);
    expect(f.groups.map((g) => g.name)).toEqual(["Other spending"]);
    expect(f.rest).toEqual([]);
  });
});

it("sorts common categories, and your own choice wins", () => {
  const sub = (name: string, own?: string) => subOf({ name, amount: 1, sub: own });
  expect(["Alimony", "Property tax", "Internet", "Auto loan", "Gas", "Preschool", "Dog food", "Food", "Restaurants", "Unexpected costs", "Gas & electric"].map((n) => sub(n))).toEqual(
    ["Family support", "Housing", "Utilities", "Transport", "Transport", "Kids", "Pets", "Groceries", "Eating out", "Unplanned", "Utilities"],
  );
  expect([sub("Mystery"), sub("Rent", "My place")]).toEqual(["Mystery", "My place"]);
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
