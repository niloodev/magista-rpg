import { createStore } from "zustand/vanilla";

import { createArenaSlice } from "@/modules/arena/store";
import { createSessionSlice } from "@/modules/auth/store";
import { createImagesSlice } from "@/modules/images/store";
import { createJournalSlice } from "@/modules/journal/store";
import { createLibrarySlice } from "@/modules/library/store";
import { createMarkedSlice } from "@/modules/marked/store";
import { createSheetSlice } from "@/modules/sheet/store";
import { createShowcaseSlice } from "@/modules/showcase/store";
import { createTableSlice } from "@/modules/table/store";

import type { AppStore } from "./appSlice.types";
import { withSession } from "./appSlice.utils";

/**
 * Creates the app-wide store by combining every feature slice. Changing the account clears what the others loaded.
 */
export function createAppStore() {
  return createStore<AppStore>()((...args) => ({
    ...createSessionSlice(...args),
    ...createTableSlice(...args),
    ...createSheetSlice(...args),
    ...createLibrarySlice(...args),
    ...createMarkedSlice(...args),
    ...createArenaSlice(...args),
    ...createImagesSlice(...args),
    ...createShowcaseSlice(...args),
    ...createJournalSlice(...args),
    setSession: (data) => args[0]((state) => withSession(state, data)),
  }));
}
