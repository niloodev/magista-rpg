"use client";

import type { IRollResult } from "@magista/shared";
import { useCallback, useState } from "react";

import { toMediaUrl } from "@/core/services/http";
import { useApp } from "@/modules/shell/store";
import { showcaseFromRoll } from "@/modules/showcase/showcase.utils";

/**
 * Showcase cards open the image viewer again from the feed (only in this tab); an image deleted from the
 * library since then falls back to the icon.
 */
export function useRollCard(roll: IRollResult) {
  const openShowcase = useApp((state) => state.openShowcase);
  const [broken, setBroken] = useState(false);
  const openImage = useCallback(() => {
    const showcase = showcaseFromRoll(roll);
    if (showcase) openShowcase(showcase);
  }, [roll, openShowcase]);
  return {
    openImage,
    imageUrl: roll.image && !broken ? toMediaUrl(roll.image.thumbUrl ?? roll.image.url) : null,
    onImageError: () => setBroken(true),
  };
}
