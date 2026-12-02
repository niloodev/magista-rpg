import type { IRollResult } from "@magista/shared";
import { describe, expect, it } from "vitest";

import { clampPan, clampZoom, showcaseFromRoll, zoomAt } from "./showcase.utils";

const VIEW = { width: 1000, height: 800 };

describe("showcase utils", () => {
  it("rebuilds the showcase of a feed card", () => {
    const roll = {
      id: "s",
      kind: "showcase",
      characterId: null,
      characterName: "Mestre",
      portraitUrl: null,
      rolledByGm: true,
      title: "Pista",
      subtitle: "",
      rows: [],
      notes: [],
      createdAt: "2026-12-01T00:00:00.000Z",
      image: { showcaseId: "s", url: "/media/a", thumbUrl: null, width: 4, height: 3 },
      restricted: true,
    } satisfies IRollResult;
    expect(showcaseFromRoll(roll)).toMatchObject({ id: "s", title: "Pista", audience: "some" });
    expect(showcaseFromRoll({ ...roll, image: undefined })).toBeNull();
  });

  it("keeps zoom and pan in range", () => {
    expect(clampZoom(0.2)).toBe(1);
    expect(clampZoom(20)).toBe(8);
    expect(clampPan({ x: 900, y: -900 }, 2, VIEW)).toEqual({ x: 500, y: -400 });
    expect(clampPan({ x: 50, y: 0 }, 1, VIEW)).toEqual({ x: 0, y: 0 });
  });

  it("zooms around the cursor", () => {
    const zoomed = zoomAt({ scale: 1, x: 0, y: 0 }, 2, { x: 100, y: 0 }, VIEW);
    expect(zoomed).toEqual({ scale: 2, x: -100, y: 0 });
    expect(zoomAt(zoomed, 1, { x: 0, y: 0 }, VIEW)).toEqual({ scale: 1, x: 0, y: 0 });
  });
});
