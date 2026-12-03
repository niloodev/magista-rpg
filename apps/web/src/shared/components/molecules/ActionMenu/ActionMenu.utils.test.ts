import { describe, expect, it } from "vitest";

import { alignsStart, shouldOpenUp } from "./ActionMenu.utils";

const bounds = { top: 0, bottom: 600 };

describe("shouldOpenUp", () => {
  it("opens down when the menu fits below", () => {
    expect(shouldOpenUp({ top: 100, bottom: 136 }, 200, bounds)).toBe(false);
  });

  it("opens up near the bottom of the scroll area", () => {
    expect(shouldOpenUp({ top: 520, bottom: 556 }, 200, bounds)).toBe(true);
  });

  it("stays down when there is even less room above", () => {
    expect(shouldOpenUp({ top: 40, bottom: 76 }, 600, bounds)).toBe(false);
  });

  it("lines up with the button start near the left edge of the screen", () => {
    expect(alignsStart({ right: 120 })).toBe(true);
    expect(alignsStart({ right: 800 })).toBe(false);
    expect(alignsStart(undefined)).toBe(false);
  });
});
