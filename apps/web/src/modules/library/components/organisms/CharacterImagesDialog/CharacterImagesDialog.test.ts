import type { ILibraryImage } from "@magista/shared";
import { describe, expect, it } from "vitest";

import { EMPTY_DRAFT } from "./CharacterImagesDialog.constants";
import { imageChangeOf } from "./CharacterImagesDialog.utils";

const picked: ILibraryImage = {
  id: "img",
  name: "Talis",
  folderId: null,
  position: 0,
  url: "/media/media/img/full.webp",
  thumbUrl: null,
  displayUrl: null,
  width: 10,
  height: 10,
  bytes: 10,
  contentType: "image/webp",
  createdAt: "2026-12-01T00:00:00.000Z",
  usageCount: 0,
};

describe("imageChangeOf", () => {
  it("links the library image chosen, even over a saved image", () => {
    expect(imageChangeOf("avatar", { ...EMPTY_DRAFT, picked }, "/media/a.png")).toEqual({
      kind: "avatar",
      action: "asset",
      assetId: "img",
    });
  });

  it("removes only when there is a saved image", () => {
    expect(imageChangeOf("art", { ...EMPTY_DRAFT, removed: true }, "/media/a.png")).toEqual({
      kind: "art",
      action: "remove",
    });
    expect(imageChangeOf("art", { ...EMPTY_DRAFT, removed: true }, null)).toBeNull();
  });

  it("does nothing for an untouched field", () => {
    expect(imageChangeOf("avatar", EMPTY_DRAFT, "/media/a.png")).toBeNull();
  });
});
