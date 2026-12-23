import type { z } from "zod";

import type {
  IMAGE_USAGE_KINDS,
  imageLibrarySchema,
  imageUploadResultSchema,
  imageUsageSchema,
  imageUseSchema,
  libraryImageSchema,
  moveImageLibraryItemInputSchema,
} from "./media.schemas";

export type ILibraryImage = z.infer<typeof libraryImageSchema>;

export type IImageLibrary = z.infer<typeof imageLibrarySchema>;

export type IImageUsage = z.infer<typeof imageUsageSchema>;

export type ImageUsageKind = (typeof IMAGE_USAGE_KINDS)[number];

export type IImageUploadResult = z.infer<typeof imageUploadResultSchema>;

export type ImageUse = z.infer<typeof imageUseSchema>;

export type IMoveImageLibraryItemInput = z.infer<typeof moveImageLibraryItemInputSchema>;

/** Natural size of an image, what the use limits look at. */
export interface IImageSize {
  width: number;
  height: number;
}
