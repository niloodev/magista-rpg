import type { IFolder } from "@magista/shared";

import type { ImageActions } from "@/modules/images/hooks";

export interface ImageLibraryDialogsProps {
  actions: ImageActions;
  folders: IFolder[];
}
