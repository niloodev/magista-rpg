import type { IFolder, ILibraryImage } from "@magista/shared";

import type { ImageActions } from "@/modules/images/hooks";

export interface ImageDetailsPanelProps {
  image: ILibraryImage | null;
  folders: IFolder[];
  actions: ImageActions;
  onShowcase: (image: ILibraryImage) => void;
  /** Narrow layout: the modal opens on a plain click, not on a Ctrl or Cmd click that starts a selection of several. */
  modalOpen: boolean;
  /** Closes the modal of the narrow layout. */
  onClose: () => void;
}
