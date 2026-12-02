import type { IFolder, ILibraryImage } from "@magista/shared";
import { describe, expect, it } from "vitest";

import {
  firstOfEachFolder,
  thumbPathOf,
  uploadFolderOf,
  folderCounts,
  folderCrumbs,
  folderOptions,
  formatBytes,
  formatDimensions,
  formatType,
  parseFolderIds,
  viewUrlOf,
  visibleImages,
} from "./images.utils";

const folders: IFolder[] = [
  { id: "maps", name: "Mapas", parentId: null, position: 0 },
  { id: "crypt", name: "Cripta", parentId: "maps", position: 0 },
  { id: "npcs", name: "NPCs", parentId: null, position: 1 },
];

const image = (id: string, folderId: string | null, extra: Partial<ILibraryImage> = {}) => ({
  id,
  name: id,
  folderId,
  position: 0,
  url: `/media/${id}`,
  thumbUrl: null,
  displayUrl: null,
  width: 10,
  height: 10,
  bytes: 10,
  contentType: "image/webp",
  createdAt: "2026-12-01T00:00:00.000Z",
  usageCount: 0,
  ...extra,
});

const images: ILibraryImage[] = [
  image("Altar", "crypt", { usageCount: 2 }),
  image("Goblin", "npcs", { position: 1 }),
  image("Orc", "npcs", { position: 0, createdAt: "2026-12-02T00:00:00.000Z" }),
  image("Floresta", null),
];

describe("image library utils", () => {
  it("shows the folder images in manual order, or every match while searching", () => {
    expect(
      visibleImages(images, { folderId: "npcs", query: "", filter: "all" }).map((i) => i.id),
    ).toEqual(["Orc", "Goblin"]);
    expect(
      visibleImages(images, { folderId: null, query: "altar", filter: "all" }).map((i) => i.id),
    ).toEqual(["Altar"]);
    expect(visibleImages(images, { folderId: "crypt", query: "", filter: "unused" })).toEqual([]);
  });

  it("builds the breadcrumb and the folder options", () => {
    expect(folderCrumbs(folders, "crypt").map((crumb) => crumb.name)).toEqual([
      "Todas as imagens",
      "Mapas",
      "Cripta",
    ]);
    expect(folderCrumbs(folders, "missing")).toHaveLength(1);
    expect(folderOptions(folders).map((option) => option.id)).toEqual([
      null,
      "maps",
      "crypt",
      "npcs",
    ]);
  });

  it("counts images in subfolders too", () => {
    const counts = folderCounts(folders, images);
    expect(counts.get("maps")).toEqual({ images: 1, folders: 1 });
    expect(counts.get("npcs")).toEqual({ images: 2, folders: 0 });
  });

  it("formats sizes, dimensions and types", () => {
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(1.5 * 1024 * 1024)).toBe("1,5 MB");
    expect(formatDimensions(1920, 1080)).toBe("1.920 × 1.080 px");
    expect(formatType("image/jpeg")).toBe("JPG");
    expect(parseFolderIds('["a", 2]')).toEqual(["a"]);
    expect(parseFolderIds("{")).toEqual([]);
  });

  it("draws the first images of each folder and says when there are more", () => {
    const tree = firstOfEachFolder(images, 1);
    expect(tree.images.map((i) => i.id).sort()).toEqual(["Altar", "Floresta", "Orc"]);
    expect(tree.more).toBe(true);
    expect(firstOfEachFolder(images, 5).more).toBe(false);
  });

  it("looks at the display version of big images, never the huge original", () => {
    expect(viewUrlOf(image("a", null, { displayUrl: "/d", width: 9000 }))).toBe("/d");
    expect(viewUrlOf(image("b", null, { width: 800 }))).toBe("/media/b");
    expect(viewUrlOf(image("c", null, { width: 9000, thumbUrl: "/t" }))).toBe("/t");
  });

  it("sends dropped files to the remembered folder only while it exists", () => {
    expect(uploadFolderOf("npcs", folders)).toBe("npcs");
    expect(uploadFolderOf("gone", folders)).toBeNull();
    expect(uploadFolderOf(null, folders)).toBeNull();
  });

  it("finds the thumbnail of a stored image path", () => {
    const id = "6f1c0b2e-8a43-4c4e-9b8d-2f3a1c5d7e90";
    expect(thumbPathOf(`/media/media/${id}/full.png`)).toBe(`/media/media/${id}/thumb.webp`);
    expect(thumbPathOf("/media/legacy/avatars/a.png")).toBe("/media/legacy/avatars/a.png");
  });
});
