"use client";

import { isErrorResult, matchesSearch, type ILibraryImage } from "@magista/shared";
import {
  createElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";

import { toMediaUrl } from "@/core/services/http";
import { useImageActions, useImageLibrary, useImageUploads } from "@/modules/images/hooks";
import {
  IMAGE_FOLDERS_STORAGE_KEY,
  IMAGE_LIBRARY_ROUTE,
  IMAGE_SEARCH_BATCH,
  IMAGE_TEXTS,
  IMAGE_TREE_BATCH,
} from "@/modules/images/images.constants";
import { firstOfEachFolder, folderCounts, parseFolderIds } from "@/modules/images/images.utils";
import { moveImageLibraryItem } from "@/modules/images/services";
import type { ITreeLeafSlots } from "@/modules/library/components";
import type { ITreeMove } from "@/modules/library/library.types";
import { useApp, useAppStoreApi } from "@/modules/shell/store";
import type { ActionMenuItem } from "@/shared/components/molecules";

import type { ImageLibraryTreeProps } from "./ImageLibraryTree.types";
import { ImageTreeLeaf } from "./subcomponents";

/**
 * The image library in the Arena sidebar (GM): the folder tree with drag and drop (shown at once, undone if the
 * API refuses), open folders kept on this device, search as a flat list, uploads to the root and the menu of
 * each image (show to the players, place on the map, open in the library page, rename, move, delete).
 */
export function useImageLibraryTree({ onPlaceImage }: ImageLibraryTreeProps) {
  const store = useAppStoreApi();
  const library = useImageLibrary();
  const actions = useImageActions();
  const uploads = useImageUploads();
  const expandedFolderIds = useApp((state) => state.imageLibrary.expandedFolderIds);
  const toggleFolder = useApp((state) => state.toggleImageFolder);
  const expandFolders = useApp((state) => state.expandImageFolders);
  const [query, setQuery] = useState("");
  const [showcaseImage, setShowcaseImage] = useState<ILibraryImage | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const restored = useRef(false);

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      store
        .getState()
        .setImageFolders(parseFolderIds(window.localStorage.getItem(IMAGE_FOLDERS_STORAGE_KEY)));
    } catch {
      return;
    }
  }, [store]);

  useEffect(() => {
    if (library.status !== "ready") return;
    try {
      window.localStorage.setItem(IMAGE_FOLDERS_STORAGE_KEY, JSON.stringify(expandedFolderIds));
    } catch {
      return;
    }
  }, [expandedFolderIds, library.status]);

  const { setNotice, imageItems } = actions;

  const onMove = useCallback(
    async (move: ITreeMove) => {
      if (move.kind !== "folder" && move.kind !== "image") return;
      const snapshot = store.getState().applyImageLibraryMove(move);
      const result = await moveImageLibraryItem({ ...move, kind: move.kind });
      if (!isErrorResult(result)) return;
      store.getState().restoreImageLibrary(snapshot);
      setNotice(result.error);
    },
    [store, setNotice],
  );

  const menuFor = useCallback(
    (image: ILibraryImage): ActionMenuItem[] => [
      {
        label: IMAGE_TEXTS.showcase,
        icon: "presentation",
        onSelect: () => setShowcaseImage(image),
      },
      ...(onPlaceImage
        ? [
            {
              label: IMAGE_TEXTS.placeOnMap,
              icon: "map-pin" as const,
              onSelect: () => onPlaceImage(image),
            },
          ]
        : []),
      {
        label: IMAGE_TEXTS.openPage,
        icon: "external-link",
        onSelect: () =>
          window.open(`${IMAGE_LIBRARY_ROUTE}?imagem=${encodeURIComponent(image.id)}`, "_blank"),
      },
      ...imageItems(image),
    ],
    [onPlaceImage, imageItems],
  );

  const renderLeaf = useCallback(
    (image: ILibraryImage, slots: ITreeLeafSlots) =>
      createElement(ImageTreeLeaf, { image, slots, onOpen: setShowcaseImage, menuFor }),
    [menuFor],
  );

  const portraitOf = useCallback(
    (image: ILibraryImage) => toMediaUrl(image.thumbUrl ?? image.url),
    [],
  );

  const [limit, setLimit] = useState(IMAGE_TREE_BATCH);
  const counts = useMemo(
    () => folderCounts(library.folders, library.images),
    [library.folders, library.images],
  );
  const folderSummary = useCallback(
    (_leaves: number, subfolders: number, folderId: string) =>
      IMAGE_TEXTS.folderSummary(counts.get(folderId)?.images ?? 0, subfolders),
    [counts],
  );
  const tree = useMemo(() => firstOfEachFolder(library.images, limit), [library.images, limit]);
  const matches = useMemo(
    () =>
      query.trim() ? library.images.filter((image) => matchesSearch(image.name, query)) : null,
    [library.images, query],
  );
  const results = useMemo(
    () => matches?.slice(0, IMAGE_SEARCH_BATCH * Math.ceil(limit / IMAGE_TREE_BATCH)) ?? null,
    [matches, limit],
  );

  const onFilesChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (chosen.length > 0) uploads.addFiles(chosen, null);
  };

  return {
    library,
    actions,
    uploads,
    expandedFolderIds,
    toggleFolder,
    expandFolders,
    onMove,
    menuFor,
    renderLeaf,
    portraitOf,
    query,
    setQuery: (value: string) => {
      setQuery(value);
      setLimit(IMAGE_TREE_BATCH);
    },
    treeImages: tree.images,
    folderSummary,
    results,
    resultCount: matches?.length ?? 0,
    hasMore: matches ? matches.length > (results?.length ?? 0) : tree.more,
    showMore: () => setLimit((current) => current + IMAGE_TREE_BATCH),
    fileInput,
    openFiles: () => fileInput.current?.click(),
    onFilesChosen,
    newFolder: () => actions.open({ type: "createFolder", parentId: null }),
    openShowcase: setShowcaseImage,
    showcaseImage,
    closeShowcase: () => setShowcaseImage(null),
  };
}
