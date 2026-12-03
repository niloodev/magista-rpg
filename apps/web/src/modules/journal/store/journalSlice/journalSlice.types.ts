import type { IFolder, IJournalDocument, IJournalLibrary, IJournalSummary } from "@magista/shared";

import type { ITreeMove } from "@/modules/library/library.types";
import type { LoadStatus } from "@/shared/types";

/** A document opened in the spotlight: revealed by the GM or reopened from its feed card. */
export interface IJournalSpotlight {
  documentId: string;
  /** Title of the spotlight (the document name, known before it loads). */
  title: string;
  /** The revealed copy (shown at once, without waiting for the API). */
  document: IJournalDocument | null;
  revealed: boolean;
}

export interface JournalState {
  journal: {
    library: {
      status: LoadStatus;
      error: string | null;
      folders: IFolder[];
      documents: IJournalSummary[];
      /** Number of the latest load (an older answer arriving late is ignored). */
      loadSeq: number;
    };
    expandedFolderIds: string[];
    /** Documents open in floating windows of the Arena, bottom to top (the order sets who is in front). */
    windows: string[];
    /** Fixed place of each open window (its cascade step and DOM order), kept while it is open. */
    windowSlots: Record<string, number>;
    spotlight: IJournalSpotlight | null;
  };
}

export interface JournalActions {
  /** Starts a load and returns its number, to finish or fail it. */
  startJournalLoad: () => number;
  finishJournalLoad: (seq: number, library: IJournalLibrary) => void;
  failJournalLoad: (seq: number, error: string) => void;
  /** Applies a tree move at once and returns the tree before it (to undo if the API refuses). */
  applyJournalMove: (move: ITreeMove) => IJournalLibrary;
  restoreJournal: (library: IJournalLibrary) => void;
  toggleJournalFolder: (folderId: string) => void;
  expandJournalFolders: (folderIds: string[]) => void;
  setJournalFolders: (folderIds: string[]) => void;
  /** Opens (or brings to the front) a document window. */
  openJournalWindow: (documentId: string) => void;
  closeJournalWindow: (documentId: string) => void;
  openJournalSpotlight: (spotlight: IJournalSpotlight) => void;
  closeJournalSpotlight: () => void;
}

export type JournalSlice = JournalState & JournalActions;
