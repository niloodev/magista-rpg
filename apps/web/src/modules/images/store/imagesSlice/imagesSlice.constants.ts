import type { ImagesState } from "./imagesSlice.types";

export const defaultImagesState: ImagesState = {
  imageLibrary: {
    status: "idle",
    images: [],
    folders: [],
    error: null,
    loadedAt: 0,
    expandedFolderIds: [],
  },
};
