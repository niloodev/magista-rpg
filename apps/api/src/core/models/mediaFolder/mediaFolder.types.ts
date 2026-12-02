import type { IFolder } from "@magista/shared";

export interface IMediaFolderModels {
  list: () => Promise<IFolder[]>;
  findById: (id: string) => Promise<IFolder | null>;
  /** Appends a folder after its siblings. */
  create: (name: string, parentId: string | null) => Promise<IFolder>;
  rename: (id: string, name: string) => Promise<IFolder | null>;
  /** Deletes the folder, moving its subfolders and images up to its parent; false when missing. */
  remove: (id: string) => Promise<boolean>;
  /** Moves a folder; returns false (and changes nothing) when the target is the folder or one inside it. */
  moveFolder: (id: string, parentId: string | null, index: number) => Promise<boolean>;
  /** Moves an image to `index` inside a folder; false when the image is missing. */
  moveImage: (id: string, folderId: string | null, index: number) => Promise<boolean>;
  /** Moves several images to the top of a folder (keeping their order), in one transaction; how many moved. */
  moveImages: (ids: string[], folderId: string | null) => Promise<number>;
}
