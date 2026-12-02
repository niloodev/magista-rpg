"use client";

import { imageUseIssue, type ILibraryImage } from "@magista/shared";
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";

import { toMediaUrl } from "@/core/services/http";
import { useEnsureImageLibrary, useImageUploads } from "@/modules/images/hooks";
import {
  folderCrumbs,
  formatDimensions,
  readPickerFolder,
  thumbPathOf,
  uploadFolderOf,
} from "@/modules/images/images.utils";

import { FIELD_TEXTS } from "./LibraryImageField.constants";
import type { LibraryImageFieldProps } from "./LibraryImageField.types";

const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer.types).includes("Files");

/**
 * An image field that always goes through the library: "Escolher imagem" opens the picker, and a file dropped
 * on the field is sent to the library (to the folder the picker used last, when it still exists) and chosen as
 * soon as it arrives, unless the GM chose or removed something else meanwhile. The form hears when a file is
 * on its way (`onBusyChange`) so it does not save without it.
 */
export function useLibraryImageField({
  use,
  value,
  currentPath,
  removed = false,
  error,
  onChange,
  onRemoveCurrent,
  onBusyChange,
}: LibraryImageFieldProps) {
  const library = useEnsureImageLibrary();
  const [picking, setPicking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const waitingUpload = useRef(false);

  const choose = useCallback(
    (image: ILibraryImage) => {
      const issue = imageUseIssue(image, use);
      setUploadError(issue);
      if (!issue) onChange(image);
    },
    [use, onChange],
  );

  const uploaded = useCallback(
    (image: ILibraryImage) => {
      if (!waitingUpload.current) return;
      waitingUpload.current = false;
      choose(image);
    },
    [choose],
  );

  const uploads = useImageUploads(uploaded);
  const sending = uploads.uploads.find(
    (item) => item.status === "queued" || item.status === "sending",
  );
  const failed = uploads.uploads.find((item) => item.status === "failed");
  const isSending = Boolean(sending);

  useEffect(() => {
    onBusyChange?.(isSending);
  }, [isSending, onBusyChange]);

  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);

  const clearFailures = () => {
    for (const item of uploads.uploads) if (item.status === "failed") uploads.dismiss(item.id);
    setUploadError(null);
  };

  const saved = useMemo(
    () =>
      currentPath ? (library.images.find((image) => image.url === currentPath) ?? null) : null,
    [library.images, currentPath],
  );
  const shown = value ?? (removed ? null : saved);
  const candidate = value
    ? toMediaUrl(value.thumbUrl ?? value.url)
    : removed
      ? null
      : toMediaUrl(saved?.thumbUrl ?? (currentPath ? thumbPathOf(currentPath) : null));
  const previewUrl = candidate && candidate !== brokenUrl ? candidate : null;

  const title = value
    ? value.name
    : (saved?.name ?? (currentPath ? FIELD_TEXTS.current : FIELD_TEXTS.empty));
  const detail = shown
    ? `${folderCrumbs(library.folders, shown.folderId)
        .map((crumb) => crumb.name)
        .join(" › ")} · ${formatDimensions(shown.width, shown.height)}`
    : null;
  const percent = sending ? Math.round(sending.progress * 100) : 0;

  const drop = (files: File[]) => {
    const images = files.filter((file) => file.type.startsWith("image/")).slice(0, 1);
    if (images.length === 0) return;
    clearFailures();
    waitingUpload.current = true;
    uploads.addFiles(images, uploadFolderOf(readPickerFolder(), library.folders));
  };

  return {
    previewUrl,
    title,
    detail,
    picking,
    openPicker: () => setPicking(true),
    closePicker: () => setPicking(false),
    onPicked: (image: ILibraryImage) => {
      setPicking(false);
      waitingUpload.current = false;
      clearFailures();
      choose(image);
    },
    dragging,
    sendingLabel: sending ? FIELD_TEXTS.sending(percent) : null,
    sendingWidth: `${percent}%`,
    shownError: error ?? uploadError ?? failed?.error ?? null,
    canRemove: Boolean(value || (currentPath && !removed)),
    remove: () => {
      waitingUpload.current = false;
      clearFailures();
      if (value) onChange(null);
      else onRemoveCurrent();
    },
    onPreviewError: () => setBrokenUrl(candidate),
    dropHandlers: {
      onDragEnter: (event: DragEvent<HTMLDivElement>) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setDragging(true);
      },
      onDragOver: (event: DragEvent<HTMLDivElement>) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      },
      onDragLeave: (event: DragEvent<HTMLDivElement>) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setDragging(false);
      },
      onDrop: (event: DragEvent<HTMLDivElement>) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setDragging(false);
        drop(Array.from(event.dataTransfer.files));
      },
    },
  };
}
