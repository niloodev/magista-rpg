import type { ILibraryImage } from "@magista/shared";

import type { ITreeLeafSlots } from "@/modules/library/components";
import type { ActionMenuItem } from "@/shared/components/molecules";

export interface ImageTreeLeafProps {
  image: ILibraryImage;
  slots?: ITreeLeafSlots;
  onOpen: (image: ILibraryImage) => void;
  menuFor: (image: ILibraryImage) => ActionMenuItem[];
}
