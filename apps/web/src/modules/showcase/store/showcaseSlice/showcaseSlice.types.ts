import type { IShowcase } from "@magista/shared";

export interface ShowcaseState {
  showcase: {
    /** Image open in this tab's viewer (each viewer closes their own). */
    viewing: IShowcase | null;
    /** Image the GM is showing to the table right now (GM tabs only). */
    active: IShowcase | null;
  };
}

export interface ShowcaseActions {
  openShowcase: (showcase: IShowcase) => void;
  /** Closes the viewer; with an id, only when it shows that showcase (the GM closed it for everyone). */
  closeShowcase: (id?: string) => void;
  setActiveShowcase: (showcase: IShowcase | null) => void;
}

export type ShowcaseSlice = ShowcaseState & ShowcaseActions;
