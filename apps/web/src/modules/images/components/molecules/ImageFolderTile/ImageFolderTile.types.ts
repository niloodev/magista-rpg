import type { IFolder } from "@magista/shared";

import type { ActionMenuItem } from "@/shared/components/molecules";

export interface ImageFolderTileProps {
  folder: IFolder;
  summary: string;
  onOpen: (folderId: string) => void;
  /** Builds the actions menu of the folder (stable callback). */
  menuFor?: ((folder: IFolder) => ActionMenuItem[]) | null;
}
