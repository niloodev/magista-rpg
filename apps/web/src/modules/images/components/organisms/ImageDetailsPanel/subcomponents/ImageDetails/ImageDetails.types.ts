import type { ILibraryImage } from "@magista/shared";

import type { ImageDetailsPanelProps } from "../../ImageDetailsPanel.types";

export interface ImageDetailsProps extends Omit<
  ImageDetailsPanelProps,
  "image" | "modalOpen" | "onClose"
> {
  image: ILibraryImage;
}
