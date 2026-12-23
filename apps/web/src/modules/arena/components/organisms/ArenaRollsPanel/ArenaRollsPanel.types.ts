import type { IArenaDockedTabs } from "@/modules/arena/arena.types";

export interface ArenaRollsPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  width: number;
  onResize: (width: number) => void;
  onResizeCommit: (width: number) => void;
  docked: IArenaDockedTabs;
}
