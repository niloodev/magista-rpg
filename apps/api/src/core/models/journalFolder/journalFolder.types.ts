import type { IFolderTreeModels } from "@/core/models/folderTree";

export interface IJournalFolderModels extends IFolderTreeModels {
  /** Moves a document to `index` inside a folder; rejects when it is missing. */
  moveDocument: (id: string, folderId: string | null, index: number) => Promise<void>;
}
