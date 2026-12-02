import { useCallback, useMemo } from "react";

import { toMediaUrl } from "@/core/services/http";
import { formatDimensions } from "@/modules/images/images.utils";

import type { ImageTreeLeafProps } from "./ImageTreeLeaf.types";

/**
 * Row data of an image in the Arena tree: thumbnail, size, open handler and actions.
 */
export function useImageTreeLeaf({ image, onOpen, menuFor }: ImageTreeLeafProps) {
  const open = useCallback(() => onOpen(image), [onOpen, image]);
  const menu = useMemo(() => menuFor(image), [menuFor, image]);
  return {
    thumbUrl: toMediaUrl(image.thumbUrl ?? image.url),
    detail: formatDimensions(image.width, image.height),
    open,
    menu,
  };
}
