import type { IFolder } from "@magista/shared";
import { useMemo } from "react";

import type { ImageFolderTileProps } from "./ImageFolderTile.types";

/**
 * Actions of the folder tile, built again only when the folder or the builder changes.
 */
export function useImageFolderTileMenu(folder: IFolder, menuFor: ImageFolderTileProps["menuFor"]) {
  return useMemo(() => menuFor?.(folder) ?? null, [folder, menuFor]);
}
