import { IMAGE_LIBRARY_FIELD, IMAGE_LIBRARY_MAX_BYTES } from "@magista/shared";
import type { Request, Response } from "express";

import { imageLibraryErrors, type ImageLibraryError } from "@/core/controllers/imageLibrary";
import { createImageUpload } from "@/routes/routes.utils";

const libraryUpload = createImageUpload(IMAGE_LIBRARY_FIELD, IMAGE_LIBRARY_MAX_BYTES);

/**
 * Reads an image sent straight to the library (up to 60 MB) into memory, with its original file name.
 */
export async function readLibraryUpload(
  req: Request,
  res: Response,
): Promise<{ file: Buffer | undefined; fileName?: string } | { error: ImageLibraryError }> {
  const result = await libraryUpload(req, res);
  if (!("error" in result)) return result;
  return {
    error:
      result.error === "tooLarge"
        ? imageLibraryErrors.imageTooLarge
        : imageLibraryErrors.imageMissing,
  };
}
