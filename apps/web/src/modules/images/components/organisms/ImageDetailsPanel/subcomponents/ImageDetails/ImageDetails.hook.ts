"use client";

import { useMemo } from "react";

import { toMediaUrl } from "@/core/services/http";
import { useImageUsages } from "@/modules/images/hooks";
import {
  folderCrumbs,
  formatBytes,
  formatDate,
  formatDimensions,
  formatType,
  viewUrlOf,
} from "@/modules/images/images.utils";

import type { ImageDetailsProps } from "./ImageDetails.types";

/**
 * Details of the selected image: URLs, readable facts and the places that use it (loaded when it has any).
 */
export function useImageDetails({ image, folders, actions }: ImageDetailsProps) {
  const usages = useImageUsages(image);

  const facts = useMemo(() => {
    const path = folderCrumbs(folders, image.folderId)
      .map((crumb) => crumb.name)
      .join(" / ");
    return [
      { label: "Dimensões", value: formatDimensions(image.width, image.height) },
      { label: "Tamanho", value: formatBytes(image.bytes) },
      { label: "Formato", value: formatType(image.contentType) },
      { label: "Enviada em", value: formatDate(image.createdAt) },
      { label: "Pasta", value: path },
    ];
  }, [image, folders]);

  return {
    usages,
    facts,
    fullUrl: toMediaUrl(image.url),
    previewUrl: toMediaUrl(viewUrlOf(image)),
    thumbUrl: toMediaUrl(image.thumbUrl),
    rename: () => actions.open({ type: "renameImage", image }),
    move: () => actions.open({ type: "moveImages", images: [image] }),
    remove: () => actions.open({ type: "deleteImage", image }),
  };
}
