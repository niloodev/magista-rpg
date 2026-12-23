import type { IFolder, IImageUsage, ILibraryImage } from "@magista/shared";

export type ImageFilter = "all" | "used" | "unused";

export type ImageUploadStatus = "queued" | "sending" | "done" | "existing" | "failed";

/** One file of the upload queue. */
export interface IImageUpload {
  id: string;
  name: string;
  folderId: string | null;
  progress: number;
  status: ImageUploadStatus;
  error: string | null;
  /** The library image once sent. */
  imageId: string | null;
}

/** Dialogs of the image library actions (shared by the page, the Arena tab and the picker). */
export type ImageDialog =
  | { type: "createFolder"; parentId: string | null }
  | { type: "renameFolder"; folder: IFolder }
  | { type: "deleteFolder"; folder: IFolder }
  | { type: "renameImage"; image: ILibraryImage }
  | { type: "moveImages"; images: ILibraryImage[] }
  | { type: "deleteImage"; image: ILibraryImage; error?: string };

/** Places that use an image, loaded when it is selected or about to be deleted. */
export type ImageUsagesState =
  | { status: "idle" | "loading" }
  | { status: "ready"; usages: IImageUsage[] }
  | { status: "error"; error: string };

/** Breadcrumb step of the folder being browsed. */
export interface IImageCrumb {
  id: string | null;
  name: string;
  /** The folder being browsed (the last step). */
  current: boolean;
}
