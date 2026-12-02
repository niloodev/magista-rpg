"use client";

import type { ILibraryImage } from "@magista/shared";
import { createElement, useCallback, useMemo } from "react";

import { toMediaUrl } from "@/core/services/http";
import { ArenaTokenDragPreview } from "@/modules/arena/components/molecules";

import type { ArenaImagesTabProps } from "./ArenaImagesTab.types";

/**
 * Images become NPC tokens on the map: dropped from the tree (the preview turns into the token over the map)
 * or placed at the center of the view from the image menu.
 */
export function useArenaImagesTab({
  onPlaceImage,
  isOverMap,
  tokenPreviewSize,
}: Omit<ArenaImagesTabProps, "canPlace">) {
  const dropPreview = useMemo(
    () => ({
      isOver: isOverMap,
      render: (image: ILibraryImage) =>
        createElement(ArenaTokenDragPreview, {
          name: image.name,
          portraitUrl: toMediaUrl(image.thumbUrl ?? image.url),
          size: tokenPreviewSize(),
        }),
    }),
    [isOverMap, tokenPreviewSize],
  );
  const placeImage = useCallback(
    (image: ILibraryImage) => onPlaceImage(image, null),
    [onPlaceImage],
  );
  return { dropPreview, placeImage };
}
