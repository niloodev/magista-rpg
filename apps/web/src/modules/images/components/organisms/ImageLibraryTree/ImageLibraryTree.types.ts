import type { ILibraryImage } from "@magista/shared";

import type { ITreeOutsidePreview } from "@/shared/components/organisms";

export interface ImageLibraryTreeProps {
  /** "Colocar no mapa" in the image menu (a token at the center of the view); absent without a scene. */
  onPlaceImage?: (image: ILibraryImage) => void;
  /** An image dragged out of the tree and dropped at a page point (on the map). */
  onDropImage?: (image: ILibraryImage, point: { x: number; y: number }) => void;
  /** Preview shown while an image is dragged over the map (the token it will become). */
  dropPreview?: ITreeOutsidePreview<ILibraryImage>;
}
