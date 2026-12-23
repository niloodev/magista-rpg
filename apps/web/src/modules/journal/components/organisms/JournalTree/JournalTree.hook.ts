"use client";

import { isErrorResult, type IFolder, type IJournalSummary } from "@magista/shared";
import { createElement, useCallback, useState } from "react";

import type { INotice } from "@/shared/components/molecules";
import { toMediaUrl } from "@/core/services/http";
import { useJournalLoader, useJournalRowsHint } from "@/modules/journal/hooks";
import { JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import type { JournalDialog } from "@/modules/journal/journal.types";
import { journalFolderMenu } from "@/modules/journal/journal.utils";
import {
  createJournalFolder,
  deleteJournalDocument,
  deleteJournalFolder,
  moveJournalItem,
  renameJournalFolder,
} from "@/modules/journal/services";
import type { ITreeLeafSlots } from "@/modules/library/components";
import type { ITreeMove } from "@/modules/library/library.types";
import { useApp, useAppStoreApi } from "@/modules/shell/store";

import type { JournalTreeProps } from "./JournalTree.types";
import { JournalTreeLeaf } from "./subcomponents";

const NO_MENU = () => [];

/**
 * The journal tree (the page keeps the journal loaded with `useJournalSync`): the GM organizes folders and documents (drag and drop, shown at once and undone if the API
 * refuses) and runs the create, edit, access, reveal and delete dialogs; a player only browses and opens what
 * they see.
 */
export function useJournalTree({ onOpen, selectedId = null }: JournalTreeProps) {
  const store = useAppStoreApi();
  const isGm = useApp((state) => state.session.data?.account.role === "GM");
  const library = useApp((state) => state.journal.library);
  const expandedFolderIds = useApp((state) => state.journal.expandedFolderIds);
  const reload = useJournalLoader();
  const skeletonRows = useJournalRowsHint();
  const toggleFolder = useApp((state) => state.toggleJournalFolder);
  const expandFolders = useApp((state) => state.expandJournalFolders);
  const [dialog, setDialog] = useState<JournalDialog | null>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<INotice | null>(null);

  const onMove = useCallback(
    async (move: ITreeMove) => {
      if (move.kind !== "folder" && move.kind !== "document") return;
      const snapshot = store.getState().applyJournalMove(move);
      const result = await moveJournalItem({ ...move, kind: move.kind });
      if (!isErrorResult(result)) return;
      store.getState().restoreJournal(snapshot);
      setNotice({ tone: "error", text: result.error });
      void reload();
    },
    [store, reload],
  );

  const folderMenu = useCallback((folder: IFolder) => journalFolderMenu(folder, setDialog), []);

  const renderLeaf = useCallback(
    (document: IJournalSummary, slots: ITreeLeafSlots) =>
      createElement(JournalTreeLeaf, {
        document,
        slots,
        isGm,
        selected: document.id === selectedId,
        onOpen,
        onDialog: setDialog,
      }),
    [isGm, selectedId, onOpen],
  );

  const portraitOf = useCallback((document: IJournalSummary) => toMediaUrl(document.thumbUrl), []);

  const submitFolder = async (name: string): Promise<string | null> => {
    if (dialog?.type === "createFolder") {
      const result = await createJournalFolder(name, dialog.parentId);
      if (isErrorResult(result)) return result.error;
      if (dialog.parentId) expandFolders([dialog.parentId]);
    } else if (dialog?.type === "renameFolder") {
      const result = await renameJournalFolder(dialog.folder.id, name);
      if (isErrorResult(result)) return result.error;
    }
    setDialog(null);
    return null;
  };

  const confirmDelete = async () => {
    const current = dialog;
    const result =
      current?.type === "deleteDocument"
        ? await deleteJournalDocument(current.document.id)
        : current?.type === "deleteFolder"
          ? await deleteJournalFolder(current.folder.id)
          : null;
    setDialog((open) => (open === current ? null : open));
    if (result && isErrorResult(result)) {
      setNotice({ tone: "error", text: result.error });
      void reload();
    }
  };

  const deleting =
    dialog?.type === "deleteDocument"
      ? {
          title: JOURNAL_TEXTS.deleteDocumentTitle(dialog.document.name),
          message: JOURNAL_TEXTS.deleteDocumentMessage,
        }
      : dialog?.type === "deleteFolder"
        ? {
            title: JOURNAL_TEXTS.deleteFolderTitle(dialog.folder.name),
            message: JOURNAL_TEXTS.deleteFolderMessage,
          }
        : null;

  return {
    isGm,
    status: library.status,
    error: library.error,
    documents: library.documents,
    folders: library.folders,
    skeletonRows,
    expandedFolderIds,
    query,
    setQuery,
    searching: query.trim() !== "",
    toggleFolder,
    expandFolders,
    onMove,
    folderMenu: isGm ? folderMenu : NO_MENU,
    renderLeaf,
    portraitOf,
    dialog,
    closeDialog: () => setDialog(null),
    newDocument: () => setDialog({ type: "createDocument", folderId: null }),
    newFolder: () => setDialog({ type: "createFolder", parentId: null }),
    notice,
    dismissNotice: () => setNotice(null),
    onRevealed: () => setNotice({ tone: "success", text: JOURNAL_TEXTS.revealed }),
    submitFolder,
    deleting,
    confirmDelete,
    retry: () => void reload(),
  };
}
