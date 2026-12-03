import type { StateCreator } from "zustand";

import { applyTreeMove, reuseUnchanged } from "@/modules/library/library.utils";
import type { AppStore } from "@/modules/shell/store/appSlice/appSlice.types";

import { JOURNAL_WINDOW_LAYOUT } from "../../journal.constants";
import { freeSlot, keepWindows, stackWindow } from "../../journal.utils";
import { defaultJournalState } from "./journalSlice.constants";
import type { JournalSlice, JournalState } from "./journalSlice.types";

type Journal = JournalState["journal"];

export const createJournalSlice: StateCreator<AppStore, [], [], JournalSlice> = (set, get) => {
  const patch = (change: (journal: Journal) => Partial<Journal>) =>
    set((state) => ({ journal: { ...state.journal, ...change(state.journal) } }));
  const patchLibrary = (change: Partial<Journal["library"]>) =>
    patch((journal) => ({ library: { ...journal.library, ...change } }));

  return {
    ...defaultJournalState,
    startJournalLoad: () => {
      const { library } = get().journal;
      const seq = library.loadSeq + 1;
      patchLibrary(
        library.status === "ready"
          ? { loadSeq: seq }
          : { status: "loading", error: null, loadSeq: seq },
      );
      return seq;
    },
    finishJournalLoad: (seq, { folders, documents }) => {
      if (seq !== get().journal.library.loadSeq) return;
      patch((journal) => ({
        library: {
          ...journal.library,
          status: "ready",
          error: null,
          folders: reuseUnchanged(journal.library.folders, folders),
          documents: reuseUnchanged(journal.library.documents, documents),
        },
        ...keepWindows(
          journal.windows,
          journal.windowSlots,
          new Set(documents.map((doc) => doc.id)),
        ),
      }));
    },
    failJournalLoad: (seq, error) => {
      if (seq === get().journal.library.loadSeq) patchLibrary({ status: "error", error });
    },
    applyJournalMove: (move) => {
      const { folders, documents } = get().journal.library;
      const moved = applyTreeMove({ folders, leaves: documents }, move);
      patchLibrary({ folders: moved.folders, documents: moved.leaves });
      return { folders, documents };
    },
    restoreJournal: ({ folders, documents }) => patchLibrary({ folders, documents }),
    toggleJournalFolder: (folderId) =>
      patch(({ expandedFolderIds }) => ({
        expandedFolderIds: expandedFolderIds.includes(folderId)
          ? expandedFolderIds.filter((id) => id !== folderId)
          : [...expandedFolderIds, folderId],
      })),
    expandJournalFolders: (folderIds) =>
      patch(({ expandedFolderIds }) => ({
        expandedFolderIds: [...new Set([...expandedFolderIds, ...folderIds])],
      })),
    setJournalFolders: (folderIds) => patch(() => ({ expandedFolderIds: folderIds })),
    openJournalWindow: (documentId) =>
      patch(({ windows, windowSlots }) => {
        const stacked = stackWindow(windows, documentId, JOURNAL_WINDOW_LAYOUT.max);
        const kept = keepWindows(stacked, windowSlots, new Set(stacked));
        return documentId in kept.windowSlots
          ? kept
          : {
              ...kept,
              windowSlots: { ...kept.windowSlots, [documentId]: freeSlot(kept.windowSlots) },
            };
      }),
    closeJournalWindow: (documentId) =>
      patch(({ windows, windowSlots }) =>
        keepWindows(
          windows.filter((id) => id !== documentId),
          windowSlots,
          new Set(windows.filter((id) => id !== documentId)),
        ),
      ),
    openJournalSpotlight: (spotlight) => patch(() => ({ spotlight })),
    closeJournalSpotlight: () => patch(() => ({ spotlight: null })),
  };
};
