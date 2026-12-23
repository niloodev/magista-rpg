import type { IFolder } from "@magista/shared";

export interface IFolderModels {
  list: () => Promise<IFolder[]>;
  findById: (id: string) => Promise<IFolder | null>;
  create: (input: { name: string; parentId: string | null }) => Promise<IFolder>;
  /** Null when the folder is gone. */
  rename: (id: string, name: string) => Promise<IFolder | null>;
  /** False when the folder is gone. */
  remove: (id: string) => Promise<boolean>;
  /**
   * Moves a folder with every folder row locked; false when it is gone or would end up inside itself (another
   * move may have changed the tree since the caller checked).
   */
  moveFolder: (id: string, parentId: string | null, index: number) => Promise<boolean>;
  moveCharacter: (id: string, folderId: string | null, index: number) => Promise<void>;
}
