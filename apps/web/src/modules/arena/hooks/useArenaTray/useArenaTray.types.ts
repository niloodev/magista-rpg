import type { IArenaView } from "@magista/shared";

import type { IArenaSidebarState } from "@/modules/arena/arena.types";
import type { IArenaRenderToken } from "@/modules/arena/services/arenaRenderer";

export interface UseArenaTrayProps {
  isGm: boolean;
  view: IArenaView | null;
  ready: boolean;
  renderTokens: IArenaRenderToken[];
  sceneName: string | null;
  sidebar: IArenaSidebarState;
}
