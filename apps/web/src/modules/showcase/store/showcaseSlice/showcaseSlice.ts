import type { StateCreator } from "zustand";

import type { AppStore } from "@/modules/shell/store/appSlice/appSlice.types";

import { defaultShowcaseState } from "./showcaseSlice.constants";
import type { ShowcaseSlice } from "./showcaseSlice.types";

export const createShowcaseSlice: StateCreator<AppStore, [], [], ShowcaseSlice> = (set) => ({
  ...defaultShowcaseState,
  openShowcase: (viewing) => set((state) => ({ showcase: { ...state.showcase, viewing } })),
  closeShowcase: (id) =>
    set((state) =>
      id && state.showcase.viewing?.id !== id
        ? state
        : { showcase: { ...state.showcase, viewing: null } },
    ),
  setActiveShowcase: (active) => set((state) => ({ showcase: { ...state.showcase, active } })),
});
