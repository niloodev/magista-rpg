import type { IFolder, ILibraryImage } from "@magista/shared";

import type { ImageActions } from "@/modules/images/hooks";

export interface ImageDetailsPanelProps {
  image: ILibraryImage | null;
  folders: IFolder[];
  actions: ImageActions;
  onShowcase: (image: ILibraryImage) => void;
  /** Narrow layout: the modal shows for a single image, not while several are being selected. */
  modalOpen: boolean;
  /** Closes the modal of the narrow layout. */
  onClose: () => void;
}
