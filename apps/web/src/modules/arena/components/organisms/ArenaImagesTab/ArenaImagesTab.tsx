"use client";

import { memo } from "react";

import { ImageLibraryTree } from "@/modules/images/components/organisms/ImageLibraryTree";

import { useArenaImagesTab } from "./ArenaImagesTab.hook";
import type { ArenaImagesTabProps } from "./ArenaImagesTab.types";

/**
 * "Imagens" tab of the Arena sidebar (GM): the image library, whose images go to the players as a showcase or
 * to the map as NPC tokens (with a scene open).
 */
export const ArenaImagesTab = memo(function ArenaImagesTab({
  canPlace,
  onPlaceImage,
  isOverMap,
  tokenPreviewSize,
}: ArenaImagesTabProps) {
  const { dropPreview, placeImage } = useArenaImagesTab({
    onPlaceImage,
    isOverMap,
    tokenPreviewSize,
  });
  return (
    <ImageLibraryTree
      onPlaceImage={canPlace ? placeImage : undefined}
      onDropImage={canPlace ? onPlaceImage : undefined}
      dropPreview={canPlace ? dropPreview : undefined}
    />
  );
});
