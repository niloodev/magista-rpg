import type {
  IMediaAsset,
  IMediaAssetModels,
  IMediaAssetPlacement,
} from "@/core/models/mediaAsset";
import type { IAssetFileStore } from "@/core/services/media";

export interface IImageAssetsDeps {
  assets: IMediaAssetModels;
  files: IAssetFileStore;
  readSize: (body: Buffer) => { width: number; height: number } | null;
  hash: (body: Buffer) => string;
  newId: () => string;
}

/** A stored image ready to be linked: its key and natural size. */
export interface IIngestedImage {
  id: string;
  key: string;
  width: number;
  height: number;
  /** The same bytes were already stored (the asset keeps its library name and folder). */
  existing: boolean;
}

export interface IImageAssets {
  /**
   * Stores an uploaded image once: the same bytes return the asset already stored (no duplicate files), new ones
   * are optimized (WebP) with a thumbnail and land at the top of a library folder with `placement`'s name. Null
   * when the bytes are not a supported image.
   */
  ingest: (body: Buffer, placement: IMediaAssetPlacement) => Promise<IIngestedImage | null>;
  /** A stored asset by id, marked as just linked (to point something to an image of the library), or null. */
  link: (id: string) => Promise<IMediaAsset | null>;
  /**
   * Lets go of an image that a scene, sheet or token stopped using. Assets stay in the image library; an older
   * image (stored before assets existed) is deleted when nothing uses it anymore.
   */
  release: (key: string | null) => Promise<void>;
  /** Deletes an asset and its files only when nothing uses it; true when it was deleted. */
  discard: (id: string, key: string) => Promise<boolean>;
  /**
   * Moves every image stored before assets existed into an asset (optimized, with a thumbnail, without
   * duplicates) and points what used it to the new key. Reports each image moved or skipped.
   */
  adoptLegacy: (report: (line: string) => void) => Promise<{ moved: number; failed: number }>;
  /**
   * Creates the display version of big images stored before display versions existed (the showcase and the
   * library details then never send the huge original). Reports each image.
   */
  backfillDisplays: (report: (line: string) => void) => Promise<{ made: number; failed: number }>;
}
