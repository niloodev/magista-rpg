import type { IFolder, ILibraryImage, ImageUse } from "@magista/shared";
import type { MouseEvent } from "react";

import type { ImageActions, useImageLibrary, useImageUploads } from "@/modules/images/hooks";
import type { ActionMenuItem } from "@/shared/components/molecules";

export type ImageBrowserVariant = "page" | "picker";

export interface ImageBrowserProps {
  variant: ImageBrowserVariant;
  library: ReturnType<typeof useImageLibrary>;
  uploads: ReturnType<typeof useImageUploads>;
  actions: ImageActions;
  folderId: string | null;
  onFolderChange: (folderId: string | null) => void;
  selectedIds: readonly string[];
  onSelect: (image: ILibraryImage, event: MouseEvent<HTMLButtonElement>) => void;
  onActivate?: (image: ILibraryImage) => void;
  /** Use the images are picked for (a picker greys out the ones too large for it). */
  use?: ImageUse;
  /** Menu of each image (null: no menu). */
  imageMenu?: (image: ILibraryImage) => ActionMenuItem[] | null;
}

export interface IFolderTileView {
  folder: IFolder;
  summary: string;
}
