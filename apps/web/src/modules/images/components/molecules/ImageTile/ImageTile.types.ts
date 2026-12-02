import type { ILibraryImage } from "@magista/shared";
import type { MouseEvent } from "react";

import type { ActionMenuItem } from "@/shared/components/molecules";

export interface ImageTileProps {
  image: ILibraryImage;
  /** Absolute URL of the thumbnail (or null to show the image icon). */
  thumbUrl: string | null;
  selected: boolean;
  /** Why the image cannot be chosen here (too large for the use); null when it can. */
  disabledReason?: string | null;
  onSelect: (image: ILibraryImage, event: MouseEvent<HTMLButtonElement>) => void;
  /** Double click (use it right away in a picker, open it in the page). */
  onActivate?: (image: ILibraryImage) => void;
  /** Builds the actions menu of the image (stable callback; null or empty: no menu). */
  menuFor?: ((image: ILibraryImage) => ActionMenuItem[] | null) | null;
}
