import { describe, expect, it } from "vitest";
import { groupBranches, groupLabel, groupNodes, splitGroup } from "./todo-groups";
import type { Todo } from "./types";

const todo = (id: string, group: string, parentId?: string): Todo => ({ id, title: id, group, done: false, parentId });

describe("to-do groups", () => {
  it("splits legacy list names on the slash", () => {
    expect(splitGroup("Home / Garage")).toEqual({ top: "Home", sub: "Garage" });
  });
  it("builds nodes from list names when nothing is saved yet", () => {
    const nodes = groupNodes({ todoGroups: ["Home / Yard", "Money"], todos: [] });
    expect(nodes).toEqual([{ id: "Home", name: "Home" }, { id: "Home / Yard", name: "Yard", parentId: "Home" }, { id: "Money", name: "Money" }]);
    expect(groupLabel(nodes, "Home / Yard")).toBe("Home › Yard");
  });
  it("keeps saved groups and adds unsaved lists", () => {
    const nodes = groupNodes({ groups: [{ id: "g1", name: "Garage", parentId: "My Tasks" }, { id: "My Tasks", name: "My Tasks" }], todoGroups: ["My Tasks", "Work"], todos: [] });
    expect(nodes.map((n) => n.id)).toEqual(["g1", "My Tasks", "Work"]);
  });
  it("places to-dos and hangs subtasks off their parent", () => {
    const nodes = [{ id: "Home", name: "Home" }, { id: "g", name: "Garage", parentId: "Home" }];
    const b = groupBranches(nodes, [todo("a", "Home"), todo("b", "g"), todo("c", "Home", "b")]);
    expect(b).toHaveLength(1);
    expect(b[0].todos.map((t) => t.id)).toEqual(["a"]);
    expect(b[0].subs[0].todos.map((t) => t.id)).toEqual(["b"]);
    expect(b[0].count).toBe(2);
  });
});
