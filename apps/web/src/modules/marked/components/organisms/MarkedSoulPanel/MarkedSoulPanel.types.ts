import type { ISheetTrait } from "@magista/shared";

export interface MarkedSoulPanelProps {
  characterId: string;
  traits: ISheetTrait[];
  /** Saves the sheet first; false when it could not be saved, so nothing is shared. */
  onBeforeShare: () => Promise<boolean>;
}
