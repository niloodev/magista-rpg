import type { z } from "zod";

import type {
  IMAGE_LIBRARY_ITEM_KINDS,
  IMAGE_USAGE_KINDS,
  imageLibrarySchema,
  imageUploadResultSchema,
  imageUsageSchema,
  imageUseSchema,
  libraryImageSchema,
  moveImageLibraryItemInputSchema,
  moveImagesInputSchema,
  renameImageInputSchema,
  useImageInputSchema,
} from "./media.schemas";

export type ILibraryImage = z.infer<typeof libraryImageSchema>;

export type IImageLibrary = z.infer<typeof imageLibrarySchema>;

export type IImageUsage = z.infer<typeof imageUsageSchema>;

export type ImageUsageKind = (typeof IMAGE_USAGE_KINDS)[number];

export type IImageUploadResult = z.infer<typeof imageUploadResultSchema>;

export type ImageUse = z.infer<typeof imageUseSchema>;

export type ImageLibraryItemKind = (typeof IMAGE_LIBRARY_ITEM_KINDS)[number];

export type IRenameImageInput = z.infer<typeof renameImageInputSchema>;

export type IMoveImageLibraryItemInput = z.infer<typeof moveImageLibraryItemInputSchema>;

export type IUseImageInput = z.infer<typeof useImageInputSchema>;

/** Natural size of an image, what the use limits look at. */
export interface IImageSize {
  width: number;
  height: number;
}

export type IMoveImagesInput = z.infer<typeof moveImagesInputSchema>;
