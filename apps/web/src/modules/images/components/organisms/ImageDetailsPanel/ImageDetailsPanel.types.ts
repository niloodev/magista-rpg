import type { IFolder, ILibraryImage } from "@magista/shared";

import type { ImageActions } from "@/modules/images/hooks";

export interface ImageDetailsPanelProps {
  image: ILibraryImage | null;
  folders: IFolder[];
  actions: ImageActions;
  onShowcase: (image: ILibraryImage) => void;
}
