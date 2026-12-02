import type { IFolder, IImageLibrary, ILibraryImage } from "@magista/shared";

import type { ITreeMove } from "@/modules/library/library.types";
import type { LoadStatus } from "@/shared/types";

export interface ImagesState {
  imageLibrary: {
    status: LoadStatus;
    images: ILibraryImage[];
    folders: IFolder[];
    error: string | null;
    /** When the list last arrived (ms), to skip refetching on every mount. */
    loadedAt: number;
    /** Open folders of the Arena tree (saved on this device). */
    expandedFolderIds: string[];
  };
}

export interface ImagesActions {
  startImageLibraryLoad: () => void;
  finishImageLibraryLoad: (library: IImageLibrary) => void;
  failImageLibraryLoad: (error: string) => void;
  /** Applies a tree move at once and returns the data before it (to undo when the API refuses). */
  applyImageLibraryMove: (move: ITreeMove) => IImageLibrary;
  restoreImageLibrary: (library: IImageLibrary) => void;
  /** Adds or replaces images (an upload or a rename answered by the API). */
  upsertLibraryImages: (images: ILibraryImage[]) => void;
  removeLibraryImage: (imageId: string) => void;
  toggleImageFolder: (folderId: string) => void;
  expandImageFolders: (folderIds: string[]) => void;
  setImageFolders: (folderIds: string[]) => void;
}

export type ImagesSlice = ImagesState & ImagesActions;
