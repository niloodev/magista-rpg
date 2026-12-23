import { describe, expect, it } from "vitest";

import { assetProgress, formatMegabytes, runPooled, warmBudget } from "./assets.utils";

const assets = [
  { url: "/a.jpg", label: "Mapa" },
  { url: "/b.png", label: "Selo" },
];

describe("asset progress", () => {
  it("counts bytes when every size is known", () => {
    const progress = assetProgress(
      assets,
      new Map([
        ["/a.jpg", { loaded: 50, total: 100 }],
        ["/b.png", { loaded: 0, total: 100 }],
      ]),
      new Set(),
    );
    expect(progress).toMatchObject({ ratio: 0.25, current: "Mapa", done: false });
  });

  it("counts finished assets when a size is unknown", () => {
    const progress = assetProgress(
      assets,
      new Map([["/a.jpg", { loaded: 50, total: 0 }]]),
      new Set(),
    );
    expect(progress.ratio).toBe(0.25);
  });

  it("is done when all assets finished (or there are none)", () => {
    expect(assetProgress(assets, new Map(), new Set(["/a.jpg", "/b.png"]))).toMatchObject({
      ratio: 1,
      done: true,
      current: null,
    });
    expect(assetProgress([], new Map(), new Set()).done).toBe(true);
  });

  it("formats megabytes in Portuguese", () => {
    expect(formatMegabytes(2_457_000)).toBe("2,5 MB");
  });
});

describe("runPooled", () => {
  it("runs every item in order, never more than the limit at once", async () => {
    let running = 0;
    let peak = 0;
    const started: number[] = [];
    await runPooled([1, 2, 3, 4, 5], 2, async (item) => {
      started.push(item);
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 1));
      running -= 1;
    });
    expect(started).toEqual([1, 2, 3, 4, 5]);
    expect(peak).toBe(2);
  });

  it("finishes at once with nothing to run", async () => {
    await expect(runPooled([], 3, async () => undefined)).resolves.toBeUndefined();
  });
});

describe("warm budget", () => {
  const maps = [
    { url: "/world.jpg", label: "Mapa Mundi" },
    { url: "/1.webp", label: "Mapas", keep: false },
    { url: "/2.webp", label: "Mapas", keep: false },
  ];

  it("counts the full size of what started, only of the files that just warm the cache", () => {
    const budget = warmBudget(maps, 100);
    const bytes = new Map([["/world.jpg", { loaded: 900, total: 900 }]]);
    expect(budget.allows(bytes)).toBe(true);
    bytes.set("/1.webp", { loaded: 10, total: 90 });
    expect(budget.allows(bytes)).toBe(true);
    bytes.set("/2.webp", { loaded: 10, total: 0 });
    expect(budget.allows(bytes)).toBe(false);
  });

  it("has no limit by default", () => {
    expect(warmBudget(maps).allows(new Map([["/1.webp", { loaded: 1e12, total: 1e12 }]]))).toBe(
      true,
    );
  });
});
