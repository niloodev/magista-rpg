import type { IFolderTreeModels } from "@/core/models/folderTree";

export interface IFolderModels extends IFolderTreeModels {
  /** Moves a character to `index` inside a folder; rejects when it is missing. */
  moveCharacter: (id: string, folderId: string | null, index: number) => Promise<void>;
}
