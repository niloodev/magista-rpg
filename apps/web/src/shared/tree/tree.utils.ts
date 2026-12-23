import {
  byPosition,
  childFolders,
  folderPath,
  insertAt,
  isSameOrDescendant,
  matchesSearch,
  type IFolder,
} from "@magista/shared";

import { DRAG_ID_SEPARATOR, FOLDER_EDGE_RATIO, ROOT_DROP_KIND } from "./tree.constants";
import type {
  DropPosition,
  ITreeData,
  ITreeIndex,
  ITreeItemRef,
  ITreeLeaf,
  ITreeMove,
} from "./tree.types";

/**
 * Leaves (characters, scenes) that live directly inside a folder (null is the root), in manual order.
 */
export function leavesIn<L extends ITreeLeaf>(leaves: L[], folderId: string | null): L[] {
  return leaves.filter((leaf) => leaf.folderId === folderId).sort(byPosition);
}

/**
 * The tree grouped in one pass: subfolders by parent and leaves by folder (both in manual order, null is the
 * root) and the number of leaves under each folder counting every subfolder. Building the tree from it costs
 * O(folders + leaves) instead of filtering the whole lists once per folder.
 */
export function buildTreeIndex<L extends ITreeLeaf>(tree: ITreeData<L>): ITreeIndex<L> {
  const foldersByParent = new Map<string | null, IFolder[]>();
  const leavesByFolder = new Map<string | null, L[]>();
  for (const folder of tree.folders) {
    const list = foldersByParent.get(folder.parentId) ?? [];
    list.push(folder);
    foldersByParent.set(folder.parentId, list);
  }
  for (const leaf of tree.leaves) {
    const list = leavesByFolder.get(leaf.folderId) ?? [];
    list.push(leaf);
    leavesByFolder.set(leaf.folderId, list);
  }
  for (const list of foldersByParent.values()) list.sort(byPosition);
  for (const list of leavesByFolder.values()) list.sort(byPosition);
  const deepCount = new Map<string, number>();
  const visiting = new Set<string>();
  const count = (folderId: string): number => {
    const known = deepCount.get(folderId);
    if (known !== undefined) return known;
    if (visiting.has(folderId)) return 0;
    visiting.add(folderId);
    const total = (foldersByParent.get(folderId) ?? []).reduce(
      (sum, child) => sum + count(child.id),
      leavesByFolder.get(folderId)?.length ?? 0,
    );
    deepCount.set(folderId, total);
    return total;
  };
  for (const folder of tree.folders) count(folder.id);
  return {
    folders: (parentId) => foldersByParent.get(parentId) ?? [],
    leaves: (folderId) => leavesByFolder.get(folderId) ?? [],
    deepCount: (folderId) => deepCount.get(folderId) ?? 0,
  };
}

/**
 * Human readable folder path ("Campanha / NPCs"), or the root label.
 */
export function folderPathLabel(
  folders: IFolder[],
  folderId: string | null,
  rootLabel: string,
): string {
  const path = folderPath(folders, folderId);
  return path.length === 0 ? rootLabel : path.map((folder) => folder.name).join(" / ");
}

/**
 * Every leaf whose name matches the query, alphabetically, with its folder path.
 */
export function searchLeaves<L extends ITreeLeaf>(
  tree: ITreeData<L>,
  query: string,
  rootLabel: string,
): { leaf: L; path: string }[] {
  const paths = new Map<string | null, string>();
  const pathOf = (folderId: string | null): string => {
    const known = paths.get(folderId);
    if (known !== undefined) return known;
    const path = folderPathLabel(tree.folders, folderId, rootLabel);
    paths.set(folderId, path);
    return path;
  };
  return tree.leaves
    .filter((leaf) => matchesSearch(leaf.name, query))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    .map((leaf) => ({ leaf, path: pathOf(leaf.folderId) }));
}

/**
 * Applies a folder or leaf move to any folder tree, renumbering the old and the new siblings.
 */
export function applyTreeMove<L extends ITreeLeaf>(
  tree: ITreeData<L>,
  move: ITreeMove,
): ITreeData<L> {
  if (move.kind === "folder") {
    const moving = tree.folders.find((folder) => folder.id === move.id);
    if (!moving) return tree;
    const moved = tree.folders.map((folder) =>
      folder.id === move.id ? { ...folder, parentId: move.parentId } : folder,
    );
    const order = insertAt(
      childFolders(moved, move.parentId).map((folder) => folder.id),
      move.id,
      move.index,
    );
    const previous = childFolders(moved, moving.parentId).map((folder) => folder.id);
    return {
      ...tree,
      folders: moved.map((folder) => {
        const inTarget = order.indexOf(folder.id);
        if (inTarget >= 0 && folder.parentId === move.parentId)
          return { ...folder, position: inTarget };
        const inPrevious = previous.indexOf(folder.id);
        return inPrevious >= 0 ? { ...folder, position: inPrevious } : folder;
      }),
    };
  }
  const moving = tree.leaves.find((leaf) => leaf.id === move.id);
  if (!moving) return tree;
  const moved = tree.leaves.map((leaf) =>
    leaf.id === move.id ? { ...leaf, folderId: move.parentId } : leaf,
  );
  const order = insertAt(
    leavesIn(moved, move.parentId).map((leaf) => leaf.id),
    move.id,
    move.index,
  );
  const previous = leavesIn(moved, moving.folderId).map((leaf) => leaf.id);
  return {
    ...tree,
    leaves: moved.map((leaf) => {
      const inTarget = order.indexOf(leaf.id);
      if (inTarget >= 0 && leaf.folderId === move.parentId) return { ...leaf, position: inTarget };
      const inPrevious = previous.indexOf(leaf.id);
      return inPrevious >= 0 ? { ...leaf, position: inPrevious } : leaf;
    }),
  };
}

/**
 * Builds the drag id of a library item ("folder:<id>").
 */
export function toDragId(item: ITreeItemRef): string {
  return `${item.kind}${DRAG_ID_SEPARATOR}${item.id}`;
}

/**
 * Parses a drag id back into its kind and id ("crumb" for breadcrumb drop targets).
 */
export function fromDragId(dragId: string | number): { kind: string; id: string } {
  const text = String(dragId);
  const separator = text.indexOf(DRAG_ID_SEPARATOR);
  return { kind: text.slice(0, separator), id: text.slice(separator + 1) };
}

/**
 * Where a dragged item lands relative to the row under it, from the vertical position of the pointer
 * inside that row (0 = top edge, 1 = bottom edge). Leaves (characters, scenes) only go inside folders or
 * before/after leaves of the same kind; folders go before/after folders or inside them (middle of the row).
 * The root drop zone always means inside.
 */
export function dropPositionFor(
  activeKind: string,
  overKind: string,
  ratio: number,
): DropPosition | null {
  if (overKind === ROOT_DROP_KIND) return "inside";
  if (overKind === "folder") {
    if (activeKind !== "folder") return "inside";
    if (ratio < FOLDER_EDGE_RATIO) return "before";
    if (ratio > 1 - FOLDER_EDGE_RATIO) return "after";
    return "inside";
  }
  if (activeKind !== "folder" && overKind === activeKind) return ratio < 0.5 ? "before" : "after";
  return null;
}

function siblingIds(tree: ITreeData, kind: string, parentId: string | null): string[] {
  return kind === "folder"
    ? childFolders(tree.folders, parentId).map((folder) => folder.id)
    : leavesIn(tree.leaves, parentId).map((leaf) => leaf.id);
}

function parentOf(tree: ITreeData, item: ITreeItemRef): string | null | undefined {
  if (item.kind === "folder") return tree.folders.find((folder) => folder.id === item.id)?.parentId;
  return tree.leaves.find((leaf) => leaf.id === item.id)?.folderId;
}

/**
 * Turns a drop (dragged item, row under it, position) into the move sent to the API, or null when the
 * drop is invalid (a folder into itself or a descendant) or changes nothing.
 */
export function moveForTreeDrop(
  tree: ITreeData,
  active: ITreeItemRef,
  target: ITreeItemRef,
  position: DropPosition,
): ITreeMove | null {
  const currentParent = parentOf(tree, active);
  if (currentParent === undefined) return null;
  let parentId: string | null;
  let index: number;
  if (position === "inside") {
    parentId = target.kind === ROOT_DROP_KIND ? null : target.id;
    if (
      active.kind === "folder" &&
      parentId &&
      isSameOrDescendant(tree.folders, parentId, active.id)
    )
      return null;
    if (parentId === currentParent) return null;
    index = siblingIds(tree, active.kind, parentId).length;
  } else {
    if (target.kind !== active.kind || target.id === active.id) return null;
    const targetParent = parentOf(tree, { kind: active.kind, id: target.id });
    if (targetParent === undefined) return null;
    parentId = targetParent;
    if (
      active.kind === "folder" &&
      parentId &&
      isSameOrDescendant(tree.folders, parentId, active.id)
    )
      return null;
    const rest = siblingIds(tree, active.kind, parentId).filter((id) => id !== active.id);
    index = rest.indexOf(target.id) + (position === "after" ? 1 : 0);
    const current = siblingIds(tree, active.kind, parentId);
    if (parentId === currentParent && current.indexOf(active.id) === index) return null;
  }
  return { kind: active.kind, id: active.id, parentId, index };
}

/**
 * A reloaded list that keeps the previous object of every item that did not change (and the previous array when
 * nothing changed), so a refetch after the GM's own move does not redraw every memoized row.
 */
export function reuseUnchanged<T extends { id: string }>(previous: T[], next: T[]): T[] {
  const before = new Map(previous.map((item) => [item.id, item]));
  let changed = previous.length !== next.length;
  const merged = next.map((item, index) => {
    const old = before.get(item.id);
    if (old && JSON.stringify(old) === JSON.stringify(item)) {
      if (previous[index] !== old) changed = true;
      return old;
    }
    changed = true;
    return item;
  });
  return changed ? merged : previous;
}

/**
 * Open folders kept on this device; anything unreadable means none.
 */
export function parseFolderIds(raw: string | null): string[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}
