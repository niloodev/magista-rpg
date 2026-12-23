import type { IArenaPoint } from "@magista/shared";

import type { IconName } from "@/shared/components/atoms";

export interface IArenaTokenMenuItem {
  id: string;
  label: string;
  icon: IconName;
  onSelect: () => void;
  destructive?: boolean;
  /** Items of the same group come together, under its title. */
  group: string;
  /** Key that does the same, shown at the right (`aria-keyshortcuts` syntax). */
  shortcut?: string;
}

export interface ArenaTokenMenuProps {
  label: string;
  /** Page point of the right click; the menu opens there, kept inside the window. */
  anchor: IArenaPoint;
  items: IArenaTokenMenuItem[];
  onClose: () => void;
}
