import type { IArenaBounds, IArenaPoint, IArenaToken } from "@magista/shared";
import type { RefObject } from "react";

import type { ArenaEdits } from "@/modules/arena/hooks/useArenaSession";
import type { IArenaRenderToken } from "@/modules/arena/services/arenaRenderer";

export interface UseArenaTokenEditsProps {
  isGm: boolean;
  edits: ArenaEdits;
  /** Loads the scene again after a refused change. */
  load: () => Promise<void>;
  renderTokens: IArenaRenderToken[];
  selectedTokens: IArenaToken[];
  selectedTokenIds: string[];
  boundsRef: RefObject<IArenaBounds>;
  moveParty: (point: IArenaPoint) => Promise<void>;
  onAnnounce: (message: string) => void;
  onError: (message: string | null) => void;
}
