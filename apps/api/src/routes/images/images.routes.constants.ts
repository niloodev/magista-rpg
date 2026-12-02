import { imageLibraryErrors, type ImageLibraryError } from "@/core/controllers/imageLibrary";

export const IMAGE_LIBRARY_ERROR_STATUS: Record<ImageLibraryError, number> = {
  [imageLibraryErrors.gmOnly]: 403,
  [imageLibraryErrors.imageMissing]: 400,
  [imageLibraryErrors.imageInvalid]: 415,
  [imageLibraryErrors.imageTooLarge]: 413,
  [imageLibraryErrors.imageTooBig]: 400,
  [imageLibraryErrors.imageNotFound]: 404,
  [imageLibraryErrors.folderNotFound]: 404,
  [imageLibraryErrors.invalidName]: 400,
  [imageLibraryErrors.invalidFolderName]: 400,
  [imageLibraryErrors.invalidMove]: 400,
  [imageLibraryErrors.invalidFolderMove]: 400,
  [imageLibraryErrors.inUse]: 409,
  [imageLibraryErrors.recentlyLinked]: 409,
  [imageLibraryErrors.showcasing]: 409,
  [imageLibraryErrors.unexpected]: 500,
};
