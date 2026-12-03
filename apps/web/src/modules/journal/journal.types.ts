import type { IFolder, IJournalSummary } from "@magista/shared";

export type JournalDialog =
  | { type: "createDocument"; folderId: string | null }
  | { type: "editDocument"; documentId: string }
  | { type: "access"; document: IJournalSummary }
  | { type: "reveal"; document: IJournalSummary }
  | { type: "deleteDocument"; document: IJournalSummary }
  | { type: "createFolder"; parentId: string | null }
  | { type: "renameFolder"; folder: IFolder }
  | { type: "deleteFolder"; folder: IFolder };

/** Where a document opens from the tree: a floating window (Arena) or the reading pane (Jornal page). */
export type JournalOpenHandler = (documentId: string) => void;
