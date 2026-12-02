import type { ILibraryImage } from "@magista/shared";
import { describe, expect, it } from "vitest";

import { createAppStore } from "@/modules/shell/store/appSlice/appSlice";

const image = (id: string, folderId: string | null, position: number): ILibraryImage => ({
  id,
  name: id,
  folderId,
  position,
  url: `/media/${id}`,
  thumbUrl: null,
  displayUrl: null,
  width: 10,
  height: 10,
  bytes: 10,
  contentType: "image/webp",
  createdAt: "2026-12-01T00:00:00.000Z",
  usageCount: 0,
});

const folder = { id: "f", name: "Mapas", parentId: null, position: 0 };

describe("images slice", () => {
  it("loads the library and drops open folders that no longer exist", () => {
    const store = createAppStore();
    store.getState().setImageFolders(["f", "gone"]);
    store.getState().startImageLibraryLoad();
    expect(store.getState().imageLibrary.status).toBe("loading");
    store.getState().finishImageLibraryLoad({ images: [image("a", null, 0)], folders: [folder] });
    expect(store.getState().imageLibrary).toMatchObject({
      status: "ready",
      expandedFolderIds: ["f"],
    });
    store.getState().failImageLibraryLoad("x");
    expect(store.getState().imageLibrary.status).toBe("ready");
  });

  it("moves images at once and restores them when the API refuses", () => {
    const store = createAppStore();
    store.getState().finishImageLibraryLoad({
      images: [image("a", null, 0), image("b", null, 1)],
      folders: [folder],
    });
    const before = store.getState().applyImageLibraryMove({
      kind: "image",
      id: "a",
      parentId: "f",
      index: 0,
    });
    expect(store.getState().imageLibrary.images.find((i) => i.id === "a")?.folderId).toBe("f");
    store.getState().restoreImageLibrary(before);
    expect(store.getState().imageLibrary.images.find((i) => i.id === "a")?.folderId).toBeNull();
  });

  it("adds new uploads on top, replaces known ones and removes deleted ones", () => {
    const store = createAppStore();
    store.getState().finishImageLibraryLoad({ images: [image("a", null, 0)], folders: [] });
    store
      .getState()
      .upsertLibraryImages([{ ...image("a", null, 0), name: "Novo" }, image("b", null, 0)]);
    expect(store.getState().imageLibrary.images.map((i) => i.name)).toEqual(["b", "Novo"]);
    store.getState().removeLibraryImage("b");
    expect(store.getState().imageLibrary.images).toHaveLength(1);
  });
});
