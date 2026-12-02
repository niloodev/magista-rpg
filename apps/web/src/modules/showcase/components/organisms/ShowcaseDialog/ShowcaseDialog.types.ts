import type { ILibraryImage } from "@magista/shared";

export interface ShowcaseDialogProps {
  image: ILibraryImage;
  onClose: () => void;
}
