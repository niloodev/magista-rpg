import type { IFolderTreeModels } from "@/core/models/folderTree";

export interface IMediaFolderModels extends IFolderTreeModels {
  /** Moves an image to `index` inside a folder; false when the image is missing. */
  moveImage: (id: string, folderId: string | null, index: number) => Promise<boolean>;
  /** Moves several images to the top of a folder (keeping their order), in one transaction; how many moved. */
  moveImages: (ids: string[], folderId: string | null) => Promise<number>;
}
