import type { ILibraryImage } from "@magista/shared";
import { useId, useMemo } from "react";

import type { ImageTileProps } from "./ImageTile.types";

/**
 * Id of the size line (the button description) and the actions of the tile, built again only when the image or
 * the builder changes (keeps the tile memoized).
 */
export function useImageTile(image: ILibraryImage, menuFor: ImageTileProps["menuFor"]) {
  const detailId = useId();
  const menu = useMemo(() => menuFor?.(image) ?? null, [image, menuFor]);
  return { detailId, menu };
}
