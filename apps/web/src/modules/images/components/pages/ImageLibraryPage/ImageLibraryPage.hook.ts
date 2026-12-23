"use client";

import type { ILibraryImage } from "@magista/shared";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react";

import { useImageActions, useImageLibrary, useImageUploads } from "@/modules/images/hooks";
import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { useApp } from "@/modules/shell/store";
import type { ActionMenuItem } from "@/shared/components/molecules";

import { TABLE_PATH } from "./ImageLibraryPage.constants";
import { readLinkedImage } from "./ImageLibraryPage.utils";

/**
 * The GM image library page: players go back to the table; the GM browses folders, selects images (Ctrl or
 * Cmd adds to the selection, for moving several), sees the details of the last one and shows it to the
 * players. `?imagem=<id>` (from the Arena tab) opens the folder of that image with it selected.
 */
export function useImageLibraryPage() {
  const router = useRouter();
  const session = useApp((state) => state.session.data);
  const isGm = session?.account.role === "GM";
  const library = useImageLibrary({ enabled: isGm });
  const [linkedId] = useState(readLinkedImage);
  const [chosenFolder, setFolderId] = useState<string | null | undefined>(undefined);
  const [chosenIds, setSelectedIds] = useState<string[] | undefined>(undefined);
  const [detailsWanted, setDetailsWanted] = useState(true);
  const [showcaseImage, setShowcaseImage] = useState<ILibraryImage | null>(null);
  const linked = useMemo(
    () => (linkedId ? (library.images.find((image) => image.id === linkedId) ?? null) : null),
    [linkedId, library.images],
  );
  const folderId = chosenFolder !== undefined ? chosenFolder : (linked?.folderId ?? null);
  const selectedIds = useMemo(() => chosenIds ?? (linked ? [linked.id] : []), [chosenIds, linked]);
  const actions = useImageActions({
    onDeletedImage: (imageId) =>
      setSelectedIds((ids) => (ids ?? []).filter((id) => id !== imageId)),
  });
  const uploads = useImageUploads();

  useEffect(() => {
    if (session && !isGm) router.replace(TABLE_PATH);
  }, [session, isGm, router]);

  const onFolderChange = useCallback((next: string | null) => {
    setFolderId(next);
    setSelectedIds([]);
  }, []);

  const onSelect = useCallback((image: ILibraryImage, event: MouseEvent<HTMLButtonElement>) => {
    const adding = event.ctrlKey || event.metaKey;
    setDetailsWanted(!adding);
    setSelectedIds((current) => {
      const ids = current ?? [];
      if (!adding) return [image.id];
      return ids.includes(image.id) ? ids.filter((id) => id !== image.id) : [...ids, image.id];
    });
  }, []);

  const byId = useMemo(
    () => new Map(library.images.map((image) => [image.id, image])),
    [library.images],
  );
  const selected = useMemo(
    () => selectedIds.flatMap((id) => byId.get(id) ?? []),
    [selectedIds, byId],
  );
  const { imageItems, open } = actions;

  const imageMenu = useCallback(
    (image: ILibraryImage): ActionMenuItem[] => [
      {
        label: IMAGE_TEXTS.showcase,
        icon: "presentation",
        onSelect: () => setShowcaseImage(image),
      },
      ...imageItems(image),
    ],
    [imageItems],
  );

  return {
    ready: Boolean(session && isGm),
    library,
    actions,
    uploads,
    folderId,
    onFolderChange,
    selectedIds,
    onSelect,
    imageMenu,
    current: selected[selected.length - 1] ?? null,
    detailsOpen: detailsWanted && selected.length === 1,
    selectionCount: selected.length,
    moveSelection: () => open({ type: "moveImages", images: selected }),
    clearSelection: () => setSelectedIds([]),
    showcaseImage,
    openShowcase: setShowcaseImage,
    closeShowcase: () => setShowcaseImage(null),
  };
}
