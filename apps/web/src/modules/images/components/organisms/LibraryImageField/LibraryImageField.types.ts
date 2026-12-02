import type { ILibraryImage, ImageUse } from "@magista/shared";

import type { ImageFieldShape } from "@/shared/components/molecules";

export interface LibraryImageFieldProps {
  id: string;
  label: string;
  /** Short note under the field (what the image is for, the size it accepts). */
  hint: string;
  shape: ImageFieldShape;
  /** Use the image is for (images too large for it cannot be chosen). */
  use: ImageUse;
  /** Image chosen in this form (not saved yet). */
  value: ILibraryImage | null;
  /** Path of the saved image ("/media/..."), shown while nothing new is chosen. */
  currentPath: string | null;
  /** The saved image is marked to be removed on save. */
  removed?: boolean;
  error?: string | null;
  onChange: (image: ILibraryImage | null) => void;
  onRemoveCurrent: () => void;
  onUndoRemove?: () => void;
  /** Tells the form a dropped file is on its way to the library (it should wait before saving). */
  onBusyChange?: (sending: boolean) => void;
}
