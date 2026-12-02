import type { IShowcase } from "@magista/shared";
import { describe, expect, it } from "vitest";

import { createAppStore } from "@/modules/shell/store/appSlice/appSlice";

const showcase = (id: string): IShowcase => ({
  id,
  assetId: "a",
  title: "",
  imageUrl: "/media/a",
  thumbUrl: null,
  width: 10,
  height: 10,
  audience: "table",
  shownAt: "2026-12-01T00:00:00.000Z",
});

describe("showcase slice", () => {
  it("opens the viewer and closes it only for the showcase the GM stopped", () => {
    const store = createAppStore();
    store.getState().openShowcase(showcase("one"));
    store.getState().closeShowcase("other");
    expect(store.getState().showcase.viewing?.id).toBe("one");
    store.getState().closeShowcase("one");
    expect(store.getState().showcase.viewing).toBeNull();
    store.getState().openShowcase(showcase("two"));
    store.getState().closeShowcase();
    expect(store.getState().showcase.viewing).toBeNull();
  });

  it("tracks what the GM is showing", () => {
    const store = createAppStore();
    store.getState().setActiveShowcase(showcase("one"));
    expect(store.getState().showcase.active?.id).toBe("one");
    store.getState().setActiveShowcase(null);
    expect(store.getState().showcase.active).toBeNull();
  });
});
