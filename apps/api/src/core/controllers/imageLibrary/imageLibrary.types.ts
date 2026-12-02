import type {
  ControllerResult,
  IFolder,
  IImageLibrary,
  IImageUploadResult,
  IImageUsage,
  ILibraryImage,
} from "@magista/shared";

import type { IImageAssets } from "@/core/controllers/mediaAsset";
import type { IMediaAssetModels } from "@/core/models/mediaAsset";
import type { IMediaFolderModels } from "@/core/models/mediaFolder";

import type { IViewer } from "../controllers.types";
import type { ImageLibraryError } from "./imageLibrary.errors";

export interface IImageLibraryControllerDeps {
  images: Pick<
    IMediaAssetModels,
    "listLibrary" | "findImage" | "findById" | "rename" | "listUsages"
  >;
  folders: IMediaFolderModels;
  assets: Pick<IImageAssets, "ingest" | "discard">;
  readSize: (body: Buffer) => { width: number; height: number } | null;
  /** Whether the GM is showing this image to the table right now (it cannot be deleted meanwhile). */
  isShowcased: (assetId: string) => boolean;
}

/** A file sent straight to the library: the bytes, the original file name and the folder (raw query). */
export interface ILibraryUpload {
  file: Buffer | undefined;
  fileName: string | undefined;
  folderId: unknown;
}

type Result<T> = Promise<ControllerResult<T, ImageLibraryError>>;

export interface IImageLibraryController {
  list: (viewer: IViewer) => Result<IImageLibrary>;
  upload: (viewer: IViewer, upload: ILibraryUpload) => Result<IImageUploadResult>;
  rename: (viewer: IViewer, id: string, input: unknown) => Result<ILibraryImage>;
  usages: (viewer: IViewer, id: string) => Result<IImageUsage[]>;
  /** Deletes an image only when no sheet, scene or token uses it. */
  remove: (viewer: IViewer, id: string) => Result<{ id: string }>;
  move: (viewer: IViewer, input: unknown) => Result<null>;
  /** Moves several images to the top of a folder at once. */
  moveMany: (viewer: IViewer, input: unknown) => Result<{ moved: number }>;
  createFolder: (viewer: IViewer, input: unknown) => Result<IFolder>;
  renameFolder: (viewer: IViewer, id: string, input: unknown) => Result<IFolder>;
  deleteFolder: (viewer: IViewer, id: string) => Result<{ id: string }>;
}
