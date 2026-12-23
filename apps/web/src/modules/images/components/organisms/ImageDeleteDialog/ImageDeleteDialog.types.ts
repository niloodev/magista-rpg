import type { ILibraryImage } from "@magista/shared";

import type { ImageUsagesState } from "@/modules/images/images.types";

export interface ImageDeleteDialogProps {
  image: ILibraryImage;
  usages: ImageUsagesState;
  /** Why the last try failed (shown here: the page behind may be covered by the details modal). */
  error?: string;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}
