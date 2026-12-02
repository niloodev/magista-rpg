import type { StateCreator } from "zustand";

import { applyTreeMove, reuseUnchanged } from "@/modules/library/library.utils";
import type { AppStore } from "@/modules/shell/store/appSlice/appSlice.types";

import { defaultImagesState } from "./imagesSlice.constants";
import type { ImagesSlice, ImagesState } from "./imagesSlice.types";

type Library = ImagesState["imageLibrary"];

export const createImagesSlice: StateCreator<AppStore, [], [], ImagesSlice> = (set, get) => {
  const update = (change: (library: Library) => Partial<Library>) =>
    set((state) => ({ imageLibrary: { ...state.imageLibrary, ...change(state.imageLibrary) } }));

  return {
    ...defaultImagesState,
    startImageLibraryLoad: () =>
      update((library) => ({
        status: library.status === "ready" ? "ready" : "loading",
        error: null,
      })),
    finishImageLibraryLoad: ({ images, folders }) =>
      update((library) => {
        const present = new Set(folders.map((folder) => folder.id));
        const kept = library.expandedFolderIds.filter((id) => present.has(id));
        return {
          status: "ready",
          images: reuseUnchanged(library.images, images),
          folders: reuseUnchanged(library.folders, folders),
          error: null,
          loadedAt: Date.now(),
          expandedFolderIds:
            kept.length === library.expandedFolderIds.length ? library.expandedFolderIds : kept,
        };
      }),
    failImageLibraryLoad: (error) =>
      update((library) => ({ status: library.status === "ready" ? "ready" : "error", error })),
    applyImageLibraryMove: (move) => {
      const { images, folders } = get().imageLibrary;
      const moved = applyTreeMove({ folders, leaves: images }, move);
      update(() => ({ images: moved.leaves, folders: moved.folders }));
      return { images, folders };
    },
    restoreImageLibrary: ({ images, folders }) => update(() => ({ images, folders })),
    upsertLibraryImages: (incoming) =>
      update((library) => {
        const byId = new Map(incoming.map((image) => [image.id, image]));
        const kept = library.images.map((image) => byId.get(image.id) ?? image);
        const known = new Set(library.images.map((image) => image.id));
        return { images: [...incoming.filter((image) => !known.has(image.id)), ...kept] };
      }),
    removeLibraryImage: (imageId) =>
      update((library) => ({ images: library.images.filter((image) => image.id !== imageId) })),
    toggleImageFolder: (folderId) =>
      update((library) => ({
        expandedFolderIds: library.expandedFolderIds.includes(folderId)
          ? library.expandedFolderIds.filter((id) => id !== folderId)
          : [...library.expandedFolderIds, folderId],
      })),
    expandImageFolders: (folderIds) =>
      update((library) => ({
        expandedFolderIds: [...new Set([...library.expandedFolderIds, ...folderIds])],
      })),
    setImageFolders: (folderIds) => update(() => ({ expandedFolderIds: folderIds })),
  };
};
