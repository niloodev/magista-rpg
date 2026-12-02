"use client";

import { imageUseIssue } from "@magista/shared";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";

import { toMediaUrl } from "@/core/services/http";
import { IMAGE_GRID_BATCH, IMAGE_TEXTS } from "@/modules/images/images.constants";
import type { ImageFilter } from "@/modules/images/images.types";
import {
  childFolders,
  folderCounts,
  folderCrumbs,
  visibleImages,
} from "@/modules/images/images.utils";

import { SENTINEL_MARGIN } from "./ImageBrowser.constants";
import type { ImageBrowserProps } from "./ImageBrowser.types";

const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer.types).includes("Files");

/**
 * The library explorer: breadcrumb of the open folder, its subfolders and images in manual order (or every
 * match while searching), the use filter, the grid rendered in batches as it scrolls, and uploads by the button
 * or by dropping files anywhere on it (into the open folder).
 */
export function useImageBrowser({
  library,
  uploads,
  actions,
  folderId,
  onFolderChange,
  use,
}: ImageBrowserProps) {
  const groupId = useId();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ImageFilter>("all");
  const viewKey = `${folderId ?? ""}|${query}|${filter}`;
  const [paging, setPaging] = useState({ key: viewKey, limit: IMAGE_GRID_BATCH });
  const limit = paging.key === viewKey ? paging.limit : IMAGE_GRID_BATCH;
  const [dragDepth, setDragDepth] = useState(0);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const sentinel = useRef<HTMLDivElement | null>(null);
  const { folders, images, status } = library;
  const searching = query.trim().length > 0;

  useEffect(() => {
    if (status !== "ready" || !folderId) return;
    if (!folders.some((folder) => folder.id === folderId)) onFolderChange(null);
  }, [status, folders, folderId, onFolderChange]);

  const crumbs = useMemo(() => folderCrumbs(folders, folderId), [folders, folderId]);
  const counts = useMemo(() => folderCounts(folders, images), [folders, images]);
  const folderTiles = useMemo(
    () =>
      searching || filter !== "all"
        ? []
        : childFolders(folders, folderId).map((folder) => {
            const count = counts.get(folder.id) ?? { images: 0, folders: 0 };
            return { folder, summary: IMAGE_TEXTS.folderSummary(count.images, count.folders) };
          }),
    [searching, filter, folders, folderId, counts],
  );
  const shown = useMemo(
    () => visibleImages(images, { folderId, query, filter }),
    [images, folderId, query, filter],
  );
  const tiles = useMemo(
    () =>
      shown.slice(0, limit).map((image) => ({
        image,
        thumbUrl: toMediaUrl(image.thumbUrl ?? image.url),
        disabledReason: use ? imageUseIssue(image, use) : null,
      })),
    [shown, limit, use],
  );
  const hasMore = shown.length > limit;

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting))
          setPaging((current) => ({
            key: viewKey,
            limit: (current.key === viewKey ? current.limit : IMAGE_GRID_BATCH) + IMAGE_GRID_BATCH,
          }));
      },
      { rootMargin: SENTINEL_MARGIN },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, tiles.length, viewKey]);

  const openFiles = useCallback(() => fileInput.current?.click(), []);

  const onFilesChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (chosen.length > 0) uploads.addFiles(chosen, folderId);
  };

  const dropHandlers = {
    onDragEnter: (event: DragEvent<HTMLDivElement>) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setDragDepth((depth) => depth + 1);
    },
    onDragOver: (event: DragEvent<HTMLDivElement>) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    },
    onDragLeave: (event: DragEvent<HTMLDivElement>) => {
      if (!hasFiles(event)) return;
      setDragDepth((depth) => Math.max(0, depth - 1));
    },
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setDragDepth(0);
      const dropped = Array.from(event.dataTransfer.files).filter((file) =>
        file.type.startsWith("image/"),
      );
      if (dropped.length > 0) uploads.addFiles(dropped, folderId);
    },
  };

  const currentName = crumbs[crumbs.length - 1]?.name ?? IMAGE_TEXTS.root;

  return {
    groupId,
    query,
    setQuery,
    filter,
    setFilter,
    searching,
    crumbs,
    folderTiles,
    tiles,
    total: shown.length,
    hasMore,
    sentinel,
    fileInput,
    openFiles,
    onFilesChosen,
    newFolder: () => actions.open({ type: "createFolder", parentId: folderId }),
    dragging: dragDepth > 0,
    dropLabel: IMAGE_TEXTS.dropHere(currentName),
    dropHandlers,
    emptyLabel:
      searching || filter !== "all"
        ? IMAGE_TEXTS.noResults
        : folderId
          ? IMAGE_TEXTS.emptyFolder
          : IMAGE_TEXTS.empty,
  };
}
