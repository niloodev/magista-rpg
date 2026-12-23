import type { IFolderTreeModels } from "@/core/models/folderTree";

export interface IArenaSceneFolderModels extends IFolderTreeModels {
  /** Moves a scene to `index` inside a folder; rejects when it is missing. */
  moveScene: (id: string, folderId: string | null, index: number) => Promise<void>;
}
