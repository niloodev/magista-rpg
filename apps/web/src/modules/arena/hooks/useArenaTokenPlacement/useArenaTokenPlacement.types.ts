import type {
  IArenaBounds,
  IArenaPoint,
  ICharacterSummary,
  ILibraryImage,
  TokenStyle,
} from "@magista/shared";
import type { RefObject } from "react";

import type { IArenaStageControls } from "@/modules/arena/arena.types";

export interface UseArenaTokenPlacementProps {
  /** Scene on the GM screen (the live one or the preview); null when there is none. */
  sceneId: string | null;
  enabled: boolean;
  controlsRef: RefObject<IArenaStageControls | null>;
  boundsRef: RefObject<IArenaBounds>;
  onError: (message: string) => void;
}

export interface IArenaTokenPlacement {
  placeCharacter: (character: ICharacterSummary) => void;
  dropCharacter: (character: ICharacterSummary, point: { x: number; y: number }) => void;
  npcDialogOpen: boolean;
  openNpcDialog: () => void;
  closeNpcDialog: () => void;
  /** Creates the NPC token at the center of the view; resolves to an error message or null. */
  submitNpc: (
    name: string,
    image: ILibraryImage | null,
    style: TokenStyle,
  ) => Promise<string | null>;
  /** Images dropped on the map, waiting for the style question (null when none). */
  imageDrop: { files: File[]; images: ILibraryImage[] } | null;
  /** Image files dropped from the computer at a page point (ignored outside the map). */
  dropImages: (files: File[], point: { x: number; y: number }) => void;
  /** A library image dropped on the map at a page point, or placed at the center of the view (null). */
  dropLibraryImage: (image: ILibraryImage, point: { x: number; y: number } | null) => void;
  /** Creates one NPC token per dropped image with the chosen names and style. */
  submitImageDrop: (names: string[], style: TokenStyle) => Promise<string | null>;
  closeImageDrop: () => void;
}

export type ArenaPlacementResult = { ok: true; tokenId: string } | { ok: false; error: string };

/** Images dropped on the map and the map point where they fell. */
export interface IArenaImageDrop {
  files: File[];
  images: ILibraryImage[];
  point: IArenaPoint;
}
