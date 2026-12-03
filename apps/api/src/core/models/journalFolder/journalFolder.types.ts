import type { IFolder } from "@magista/shared";

export interface IJournalFolderModels {
  list: () => Promise<IFolder[]>;
  findById: (id: string) => Promise<IFolder | null>;
  /** Appends a folder after its siblings. */
  create: (name: string, parentId: string | null) => Promise<IFolder>;
  rename: (id: string, name: string) => Promise<IFolder | null>;
  /** Deletes the folder, moving its subfolders and documents up to its parent; false when missing. */
  remove: (id: string) => Promise<boolean>;
  /** Moves a folder; returns false (and changes nothing) when the target is the folder or one inside it. */
  moveFolder: (id: string, parentId: string | null, index: number) => Promise<boolean>;
  moveDocument: (id: string, folderId: string | null, index: number) => Promise<void>;
}
