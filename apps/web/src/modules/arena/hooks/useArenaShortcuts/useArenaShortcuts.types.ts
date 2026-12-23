import type { IArenaPoint } from "@magista/shared";
import type { RefObject } from "react";

import type { IArenaStageControls } from "@/modules/arena/arena.types";

export interface UseArenaShortcutsProps {
  controlsRef: RefObject<IArenaStageControls | null>;
  tokenIds: string[];
  /** First selected token (its menu opens by keyboard), or null with nothing selected. */
  selectedId: string | null;
  canRemove: boolean;
  /** Moves the selection one step; false when nothing in it can move. */
  nudge: (delta: IArenaPoint, large: boolean) => boolean;
  copySelection: () => boolean;
  paste: () => boolean;
  openMenu: (tokenId: string | null, client: IArenaPoint) => void;
  onChange: () => void;
  onRemove: () => void;
}
