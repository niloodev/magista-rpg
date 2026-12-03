import type { JournalState } from "./journalSlice.types";

export const defaultJournalState: JournalState = {
  journal: {
    library: { status: "idle", error: null, folders: [], documents: [], loadSeq: 0 },
    expandedFolderIds: [],
    windows: [],
    windowSlots: {},
    spotlight: null,
  },
};
