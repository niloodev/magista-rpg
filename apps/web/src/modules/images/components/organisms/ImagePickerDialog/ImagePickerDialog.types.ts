import type { ILibraryImage, ImageUse } from "@magista/shared";

export interface ImagePickerDialogProps {
  /** What the image will be used for (images too large for it cannot be chosen). */
  use: ImageUse;
  onPick: (image: ILibraryImage) => void;
  onClose: () => void;
}
