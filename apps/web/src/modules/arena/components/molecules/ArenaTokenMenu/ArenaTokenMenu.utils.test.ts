import { describe, expect, it } from "vitest";

import { menuGroups, menuPosition, shortcutLabel } from "./ArenaTokenMenu.utils";

const viewport = { width: 1000, height: 800 };
const size = { width: 200, height: 300 };

describe("menuPosition", () => {
  it("opens to the right and below the click", () => {
    expect(menuPosition({ x: 100, y: 100 }, size, viewport)).toEqual({ x: 100, y: 100 });
  });

  it("flips near the right and bottom edges", () => {
    expect(menuPosition({ x: 950, y: 700 }, size, viewport)).toEqual({ x: 750, y: 400 });
  });

  it("never leaves the window", () => {
    expect(menuPosition({ x: 50, y: 200 }, { width: 200, height: 790 }, viewport)).toEqual({
      x: 50,
      y: 8,
    });
  });
});

describe("menuGroups", () => {
  it("keeps the order of the groups and of the items inside them", () => {
    const item = (id: string, group: string) => ({
      id,
      group,
      label: id,
      icon: "x" as const,
      onSelect: () => undefined,
    });
    const groups = menuGroups([item("a", "Combate"), item("b", "Token"), item("c", "Combate")]);
    expect(groups.map((group) => [group.title, group.items.map((entry) => entry.id)])).toEqual([
      ["Combate", ["a", "c"]],
      ["Token", ["b"]],
    ]);
  });
});

describe("shortcutLabel", () => {
  it("shortens the key names", () => {
    expect(shortcutLabel("Control+C")).toBe("Ctrl+C");
    expect(shortcutLabel("M")).toBe("M");
  });
});
