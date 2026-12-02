"use client";

import { imageFitsUse, type ILibraryImage } from "@magista/shared";
import { useCallback, useMemo, useState } from "react";

import { useImageActions, useImageLibrary, useImageUploads } from "@/modules/images/hooks";
import { IMAGE_TEXTS, IMAGE_USE_LABELS } from "@/modules/images/images.constants";
import {
  formatDimensions,
  readPickerFolder,
  savePickerFolder,
} from "@/modules/images/images.utils";

import type { ImagePickerDialogProps } from "./ImagePickerDialog.types";

/**
 * The library picker: opens in the last folder used on this device, a click selects (a double click uses
 * right away), and an upload made here is selected as soon as it arrives (when it fits the use).
 */
export function useImagePickerDialog({ use, onPick }: ImagePickerDialogProps) {
  const library = useImageLibrary();
  const actions = useImageActions();
  const [folderId, setFolderId] = useState<string | null>(readPickerFolder);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const uploads = useImageUploads(
    useCallback(
      (image: ILibraryImage) => {
        if (imageFitsUse(image, use)) setSelectedId(image.id);
      },
      [use],
    ),
  );

  const selected = useMemo(
    () => library.images.find((image) => image.id === selectedId) ?? null,
    [library.images, selectedId],
  );

  const onFolderChange = useCallback((next: string | null) => {
    setFolderId(next);
    savePickerFolder(next);
  }, []);

  const onSelect = useCallback((image: ILibraryImage) => setSelectedId(image.id), []);

  const onActivate = useCallback(
    (image: ILibraryImage) => {
      if (imageFitsUse(image, use)) onPick(image);
    },
    [use, onPick],
  );

  const selectedIds = useMemo(() => (selectedId ? [selectedId] : []), [selectedId]);

  return {
    title: IMAGE_TEXTS.pickerTitle(IMAGE_USE_LABELS[use]),
    library,
    actions,
    uploads,
    folderId,
    onFolderChange,
    selectedIds,
    onSelect,
    onActivate,
    selected,
    selectedDetail: selected ? formatDimensions(selected.width, selected.height) : null,
    confirm: () => selected && onPick(selected),
  };
}
