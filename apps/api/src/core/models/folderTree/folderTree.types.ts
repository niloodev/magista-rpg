import type { IFolder } from "@magista/shared";

import type { Prisma } from "@/generated/prisma/client";

export type FolderTreeTx = Prisma.TransactionClient;

/** The tables of one tree: folders inside folders, and the leaves (sheets, scenes, images...) they hold. */
export interface IFolderTreeConfig {
  folderTable: string;
  leafTable: string;
  /** Tie break after `position` when ordering the leaves. */
  leafTieBreak: "name" | "newest";
  /** Whether moving a leaf to another folder counts as an update of it (`updatedAt`). */
  touchesLeaf: boolean;
  /** Taken before reordering leaves, when something else also writes their order. */
  lockLeaves?: (tx: FolderTreeTx) => Promise<unknown>;
}

export interface IFolderTreeModels {
  list: () => Promise<IFolder[]>;
  findById: (id: string) => Promise<IFolder | null>;
  /** Appends a folder after its siblings. */
  create: (name: string, parentId: string | null) => Promise<IFolder>;
  /** Null when the folder is gone. */
  rename: (id: string, name: string) => Promise<IFolder | null>;
  /** Deletes the folder, moving what it holds to the end of its parent; false when it is gone. */
  remove: (id: string) => Promise<boolean>;
  /**
   * Moves a folder with every folder row locked; false (and nothing changes) when it is gone or would end up
   * inside itself, since another move may have changed the tree after the caller checked.
   */
  moveFolder: (id: string, parentId: string | null, index: number) => Promise<boolean>;
}

export interface IFolderTree {
  models: IFolderTreeModels;
  /** Moves a leaf to `index` inside a folder; false when the leaf is missing. */
  moveLeaf: (id: string, folderId: string | null, index: number) => Promise<boolean>;
  /** Moves several leaves to the top of a folder (keeping the order asked), at once; how many moved. */
  moveLeaves: (ids: string[], folderId: string | null) => Promise<number>;
}
