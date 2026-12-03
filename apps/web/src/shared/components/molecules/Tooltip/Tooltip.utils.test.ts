import { describe, expect, it } from "vitest";

import { tooltipPosition } from "./Tooltip.utils";

const viewport = { width: 1000, height: 800 };
const size = { width: 80, height: 28 };

describe("tooltipPosition", () => {
  it("centers below the target", () => {
    expect(tooltipPosition({ left: 100, top: 50, width: 40, height: 40 }, size, viewport)).toEqual({
      left: 80,
      top: 96,
    });
  });

  it("stays inside the viewport near the edges", () => {
    expect(
      tooltipPosition({ left: 970, top: 50, width: 30, height: 40 }, size, viewport).left,
    ).toBe(912);
    expect(tooltipPosition({ left: 0, top: 50, width: 20, height: 40 }, size, viewport).left).toBe(
      8,
    );
  });

  it("flips above when there is no room below", () => {
    expect(
      tooltipPosition({ left: 100, top: 760, width: 40, height: 30 }, size, viewport).top,
    ).toBe(726);
  });
});
