import type { IFolder } from "@magista/shared";
import { describe, expect, it } from "vitest";

import {
  applyTreeMove,
  buildTreeIndex,
  dropPositionFor,
  folderPathLabel,
  fromDragId,
  moveForTreeDrop,
  parseFolderIds,
  reuseUnchanged,
  searchLeaves,
  toDragId,
} from "./tree.utils";

const leaf = (id: string, name: string, folderId: string | null, position: number) => ({
  id,
  name,
  folderId,
  position,
});

const folders: IFolder[] = [
  { id: "f1", name: "Campanha", parentId: null, position: 0 },
  { id: "f2", name: "NPCs", parentId: "f1", position: 0 },
  { id: "f3", name: "Arquivo", parentId: null, position: 1 },
];

const tree = {
  folders,
  leaves: [
    leaf("a", "Kael", null, 0),
    leaf("b", "Lyra", null, 1),
    leaf("c", "Óton", "f2", 0),
    leaf("d", "Brisa", "f1", 0),
  ],
};

describe("folder tree", () => {
  it("reads the open folders saved on the device safely", () => {
    expect(parseFolderIds('["a", 2, "b"]')).toEqual(["a", "b"]);
    expect(parseFolderIds("{}")).toEqual([]);
    expect(parseFolderIds("nope")).toEqual([]);
    expect(parseFolderIds(null)).toEqual([]);
  });

  it("names the root with the label of each tree in the search results", () => {
    expect(searchLeaves(tree, "a", "Todas as cenas").map(({ path }) => path)).toEqual([
      "Campanha",
      "Todas as cenas",
      "Todas as cenas",
    ]);
    expect(folderPathLabel(folders, "f2", "Todas as cenas")).toBe("Campanha / NPCs");
  });

  it("round-trips drag ids", () => {
    expect(fromDragId(toDragId({ kind: "folder", id: "x:y" }))).toEqual({
      kind: "folder",
      id: "x:y",
    });
  });

  it("decides before, after or inside from the pointer position in the row", () => {
    expect(dropPositionFor("character", "folder", 0.05)).toBe("inside");
    expect(dropPositionFor("folder", "folder", 0.1)).toBe("before");
    expect(dropPositionFor("folder", "folder", 0.5)).toBe("inside");
    expect(dropPositionFor("folder", "folder", 0.9)).toBe("after");
    expect(dropPositionFor("character", "character", 0.2)).toBe("before");
    expect(dropPositionFor("character", "character", 0.8)).toBe("after");
    expect(dropPositionFor("folder", "character", 0.5)).toBeNull();
    expect(dropPositionFor("folder", "root", 0.5)).toBe("inside");
  });

  it("builds moves for drops inside folders and on the root", () => {
    expect(
      moveForTreeDrop(tree, { kind: "character", id: "a" }, { kind: "folder", id: "f2" }, "inside"),
    ).toEqual({
      kind: "character",
      id: "a",
      parentId: "f2",
      index: 1,
    });
    expect(
      moveForTreeDrop(tree, { kind: "character", id: "c" }, { kind: "root", id: "root" }, "inside"),
    ).toEqual({
      kind: "character",
      id: "c",
      parentId: null,
      index: 2,
    });
    expect(
      moveForTreeDrop(tree, { kind: "character", id: "a" }, { kind: "root", id: "root" }, "inside"),
    ).toBeNull();
  });

  it("reorders before and after siblings, across folders too", () => {
    expect(
      moveForTreeDrop(
        tree,
        { kind: "character", id: "a" },
        { kind: "character", id: "b" },
        "after",
      ),
    ).toEqual({
      kind: "character",
      id: "a",
      parentId: null,
      index: 1,
    });
    expect(
      moveForTreeDrop(
        tree,
        { kind: "character", id: "a" },
        { kind: "character", id: "b" },
        "before",
      ),
    ).toBeNull();
    expect(
      moveForTreeDrop(
        tree,
        { kind: "character", id: "c" },
        { kind: "character", id: "a" },
        "before",
      ),
    ).toEqual({
      kind: "character",
      id: "c",
      parentId: null,
      index: 0,
    });
    expect(
      moveForTreeDrop(tree, { kind: "folder", id: "f3" }, { kind: "folder", id: "f1" }, "before"),
    ).toEqual({
      kind: "folder",
      id: "f3",
      parentId: null,
      index: 0,
    });
  });

  it("never puts a folder inside itself or its descendants", () => {
    expect(
      moveForTreeDrop(tree, { kind: "folder", id: "f1" }, { kind: "folder", id: "f2" }, "inside"),
    ).toBeNull();
    expect(
      moveForTreeDrop(tree, { kind: "folder", id: "f1" }, { kind: "folder", id: "f1" }, "inside"),
    ).toBeNull();
    expect(
      moveForTreeDrop(tree, { kind: "folder", id: "f3" }, { kind: "folder", id: "f2" }, "inside"),
    ).toEqual({
      kind: "folder",
      id: "f3",
      parentId: "f2",
      index: 0,
    });
  });
});

describe("generic folder tree (scenes)", () => {
  const scene = (id: string, folderId: string | null, position: number) => ({
    id,
    name: id,
    folderId,
    position,
  });
  const tree = {
    folders,
    leaves: [scene("s1", null, 0), scene("s2", null, 1), scene("s3", "f2", 0)],
  };

  it("lets scenes go only inside folders or next to other scenes", () => {
    expect(dropPositionFor("scene", "scene", 0.2)).toBe("before");
    expect(dropPositionFor("scene", "folder", 0.05)).toBe("inside");
    expect(dropPositionFor("scene", "character", 0.5)).toBeNull();
  });

  it("builds and applies scene moves with the scene kind", () => {
    const move = moveForTreeDrop(
      tree,
      { kind: "scene", id: "s3" },
      { kind: "scene", id: "s1" },
      "after",
    );
    expect(move).toEqual({ kind: "scene", id: "s3", parentId: null, index: 1 });
    const moved = applyTreeMove(tree, move!);
    const root = moved.leaves
      .filter((leaf) => leaf.folderId === null)
      .sort((a, b) => a.position - b.position)
      .map((leaf) => leaf.id);
    expect(root).toEqual(["s1", "s3", "s2"]);
    expect(
      moveForTreeDrop(tree, { kind: "scene", id: "s1" }, { kind: "character", id: "a" }, "before"),
    ).toBeNull();
  });

  it("indexes the tree once, in manual order, with deep counts", () => {
    const index = buildTreeIndex({
      folders: [
        { id: "b", name: "B", parentId: null, position: 1 },
        { id: "a", name: "A", parentId: null, position: 0 },
        { id: "c", name: "C", parentId: "a", position: 0 },
      ],
      leaves: [
        { id: "x", name: "X", folderId: "c", position: 0 },
        { id: "z", name: "Z", folderId: null, position: 1 },
        { id: "y", name: "Y", folderId: null, position: 0 },
        { id: "w", name: "W", folderId: "a", position: 0 },
      ],
    });
    expect(index.folders(null).map((folder) => folder.id)).toEqual(["a", "b"]);
    expect(index.leaves(null).map((leaf) => leaf.id)).toEqual(["y", "z"]);
    expect(index.deepCount("a")).toBe(2);
    expect(index.deepCount("b")).toBe(0);
    expect(index.folders("missing")).toEqual([]);
  });

  it("counts scenes deep inside a folder", () => {
    expect(buildTreeIndex(tree).deepCount("f1")).toBe(1);
    expect(buildTreeIndex(tree).deepCount("f3")).toBe(0);
  });
});

describe("reuseUnchanged", () => {
  it("keeps the previous objects and array when a reload brings the same data", () => {
    const previous = [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
    ];
    const same = reuseUnchanged(previous, [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
    ]);
    expect(same).toBe(previous);
    const renamed = reuseUnchanged(previous, [
      { id: "a", name: "A" },
      { id: "b", name: "Bea" },
    ]);
    expect(renamed).not.toBe(previous);
    expect(renamed[0]).toBe(previous[0]);
    expect(renamed[1]).toEqual({ id: "b", name: "Bea" });
    expect(reuseUnchanged(previous, [previous[1]!, previous[0]!])).not.toBe(previous);
  });
});
