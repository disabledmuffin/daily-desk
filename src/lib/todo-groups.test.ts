import { describe, expect, it } from "vitest";
import { groupTree, splitGroup } from "./todo-groups";

describe("to-do subgroups", () => {
  it("splits list names on the slash", () => {
    expect(splitGroup("Home / Garage")).toEqual({ top: "Home", sub: "Garage" });
    expect(splitGroup("Money")).toEqual({ top: "Money", sub: null });
  });
  it("builds the tree even when only subgroups exist", () => {
    expect(groupTree(["Home / Yard", "Money", "Home", "Home / Garage"])).toEqual([
      { top: "Home", subs: ["Yard", "Garage"] },
      { top: "Money", subs: [] },
    ]);
  });
});
