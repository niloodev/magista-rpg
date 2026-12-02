"use client";

import { isErrorResult, type IFolder, type ILibraryImage } from "@magista/shared";
import { useCallback, useState } from "react";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import type { ImageDialog } from "@/modules/images/images.types";
import {
  createImageFolder,
  deleteImageFolder,
  deleteLibraryImage,
  moveLibraryImages,
  renameImageFolder,
  renameLibraryImage,
} from "@/modules/images/services";
import { useAppStoreApi } from "@/modules/shell/store";
import type { ActionMenuItem } from "@/shared/components/molecules";

import { useImageUsages } from "../useImageUsages";

/**
 * Dialogs and requests of the image library (folders, rename, move, delete), shared by the page, the Arena tab
 * and the picker. Deleting an image first lists where it is used; an image in use cannot be deleted.
 */
export function useImageActions({
  onCreatedFolder,
  onDeletedImage,
}: {
  onCreatedFolder?: (folder: IFolder) => void;
  onDeletedImage?: (imageId: string) => void;
} = {}) {
  const store = useAppStoreApi();
  const [dialog, setDialog] = useState<ImageDialog | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const usages = useImageUsages(dialog?.type === "deleteImage" ? dialog.image : null);

  const close = useCallback(() => setDialog(null), []);

  const submitName = async (name: string): Promise<string | null> => {
    if (!dialog) return null;
    if (dialog.type === "createFolder") {
      const result = await createImageFolder(name, dialog.parentId);
      if (isErrorResult(result)) return result.error;
      if (dialog.parentId) store.getState().expandImageFolders([dialog.parentId]);
      onCreatedFolder?.(result.payload);
    } else if (dialog.type === "renameFolder") {
      const result = await renameImageFolder(dialog.folder.id, name);
      if (isErrorResult(result)) return result.error;
    } else if (dialog.type === "renameImage") {
      const result = await renameLibraryImage(dialog.image.id, name);
      if (isErrorResult(result)) return result.error;
      store.getState().upsertLibraryImages([result.payload]);
    }
    setDialog(null);
    return null;
  };

  const submitMove = async (folderId: string | null): Promise<string | null> => {
    if (dialog?.type !== "moveImages") return null;
    const moving = dialog.images.filter((image) => image.folderId !== folderId);
    if (moving.length === 0) {
      setDialog(null);
      return null;
    }
    const snapshot = {
      images: store.getState().imageLibrary.images,
      folders: store.getState().imageLibrary.folders,
    };
    for (const [index, image] of moving.entries())
      store
        .getState()
        .applyImageLibraryMove({ kind: "image", id: image.id, parentId: folderId, index });
    const result = await moveLibraryImages(
      moving.map((image) => image.id),
      folderId,
    );
    if (isErrorResult(result)) {
      store.getState().restoreImageLibrary(snapshot);
      return result.error;
    }
    setDialog(null);
    return null;
  };

  const confirmDelete = async () => {
    const current = dialog;
    if (current?.type === "deleteImage") {
      const result = await deleteLibraryImage(current.image.id);
      if (isErrorResult(result)) {
        setNotice(result.error);
        setDialog(null);
        return;
      }
      store.getState().removeLibraryImage(current.image.id);
      onDeletedImage?.(current.image.id);
    } else if (current?.type === "deleteFolder") {
      const result = await deleteImageFolder(current.folder.id);
      if (isErrorResult(result)) setNotice(result.error);
    }
    setDialog(null);
  };

  const folderMenu = useCallback(
    (folder: IFolder): ActionMenuItem[] => [
      {
        label: IMAGE_TEXTS.newFolderHere,
        icon: "folder-plus",
        onSelect: () => setDialog({ type: "createFolder", parentId: folder.id }),
      },
      {
        label: IMAGE_TEXTS.rename,
        icon: "pen-line",
        onSelect: () => setDialog({ type: "renameFolder", folder }),
      },
      {
        label: IMAGE_TEXTS.remove,
        icon: "trash-2",
        destructive: true,
        onSelect: () => setDialog({ type: "deleteFolder", folder }),
      },
    ],
    [],
  );

  const imageItems = useCallback(
    (image: ILibraryImage): ActionMenuItem[] => [
      {
        label: IMAGE_TEXTS.rename,
        icon: "pen-line",
        onSelect: () => setDialog({ type: "renameImage", image }),
      },
      {
        label: IMAGE_TEXTS.move,
        icon: "folder-input",
        onSelect: () => setDialog({ type: "moveImages", images: [image] }),
      },
      {
        label: IMAGE_TEXTS.remove,
        icon: "trash-2",
        destructive: true,
        onSelect: () => setDialog({ type: "deleteImage", image }),
      },
    ],
    [],
  );

  return {
    dialog,
    open: setDialog,
    close,
    usages,
    notice,
    setNotice,
    dismissNotice: () => setNotice(null),
    submitName,
    submitMove,
    confirmDelete: () => void confirmDelete(),
    folderMenu,
    imageItems,
  };
}

export type ImageActions = ReturnType<typeof useImageActions>;
