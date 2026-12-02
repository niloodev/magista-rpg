import type { ILibraryImage } from "@magista/shared";

export interface ArenaImagesTabProps {
  /** A scene is open on the GM screen (images can become tokens). */
  canPlace: boolean;
  onPlaceImage: (image: ILibraryImage, point: { x: number; y: number } | null) => void;
  isOverMap: (point: { x: number; y: number }) => boolean;
  tokenPreviewSize: () => number;
}
