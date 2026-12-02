"use client";

import { isErrorResult, type ILibraryImage } from "@magista/shared";
import { useEffect, useState } from "react";

import type { ImageUsagesState } from "@/modules/images/images.types";
import { fetchImageUsages } from "@/modules/images/services";

const NONE: ImageUsagesState = { status: "ready", usages: [] };

const LOADING: ImageUsagesState = { status: "loading" };

/**
 * Sheets, scenes and tokens that use an image, fetched when it has any (an image nobody uses needs no request).
 */
export function useImageUsages(image: ILibraryImage | null): ImageUsagesState {
  const key = image && image.usageCount > 0 ? `${image.id}:${image.usageCount}` : null;
  const imageId = image?.id ?? null;
  const [loaded, setLoaded] = useState<{ key: string; state: ImageUsagesState } | null>(null);

  useEffect(() => {
    if (!key || !imageId) return;
    let alive = true;
    void fetchImageUsages(imageId).then((result) => {
      if (!alive) return;
      setLoaded({
        key,
        state: isErrorResult(result)
          ? { status: "error", error: result.error }
          : { status: "ready", usages: result.payload },
      });
    });
    return () => {
      alive = false;
    };
  }, [key, imageId]);

  if (!key) return NONE;
  return loaded?.key === key ? loaded.state : LOADING;
}
