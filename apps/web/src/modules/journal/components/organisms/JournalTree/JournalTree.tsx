"use client";

import { memo } from "react";

import {
  JOURNAL_ACTIONS_ROW,
  JOURNAL_ACTION_BUTTON,
  JOURNAL_TEXTS,
  JOURNAL_TREE_LABELS,
} from "@/modules/journal/journal.constants";
import { FolderTree, TreeSearchResults } from "@/modules/library/components";
import { Button, Icon, Input } from "@/shared/components/atoms";
import { ConfirmDialog, Notice } from "@/shared/components/molecules";

import { JournalTreeSkeleton } from "../../molecules";
import { JournalAudienceDialog } from "../JournalAudienceDialog";
import { JournalDocumentDialog } from "../JournalDocumentDialog";
import { JournalFolderDialog } from "../JournalFolderDialog";
import { useJournalTree } from "./JournalTree.hook";
import type { JournalTreeProps } from "./JournalTree.types";

export const JournalTree = memo(function JournalTree(props: JournalTreeProps) {
  const {
    isGm,
    status,
    error,
    documents,
    folders,
    skeletonRows,
    expandedFolderIds,
    query,
    setQuery,
    searching,
    toggleFolder,
    expandFolders,
    onMove,
    folderMenu,
    renderLeaf,
    portraitOf,
    dialog,
    closeDialog,
    newDocument,
    newFolder,
    notice,
    dismissNotice,
    onRevealed,
    submitFolder,
    deleting,
    confirmDelete,
    retry,
  } = useJournalTree(props);
  return (
    <div className="@container flex flex-col gap-4">
      {isGm && (
        <div className={JOURNAL_ACTIONS_ROW}>
          <Button
            variant="primary"
            size="sm"
            onClick={newDocument}
            icon={<Icon name="file-plus" size={14} />}
            className={JOURNAL_ACTION_BUTTON}
          >
            {JOURNAL_TEXTS.newDocument}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={newFolder}
            icon={<Icon name="folder-plus" size={14} />}
            className={JOURNAL_ACTION_BUTTON}
          >
            {JOURNAL_TEXTS.newFolder}
          </Button>
        </div>
      )}
      <Input
        type="search"
        aria-label={JOURNAL_TEXTS.searchLabel}
        placeholder={JOURNAL_TEXTS.search}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {notice && (
        <Notice tone={notice.tone} onDismiss={dismissNotice}>
          {notice.text}
        </Notice>
      )}
      {(status === "idle" || status === "loading") && (
        <JournalTreeSkeleton rows={skeletonRows} gm={isGm} announce={false} />
      )}
      {status === "error" && (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 border border-destructive/40 border-l-2 border-l-destructive bg-black/40 px-4 py-3 font-sans text-sm text-error"
        >
          <span className="flex items-center gap-2">
            <Icon name="circle-x" size={16} aria-hidden="true" />
            {error}
          </span>
          <Button variant="secondary" size="sm" onClick={retry}>
            {JOURNAL_TEXTS.retry}
          </Button>
        </div>
      )}
      {status === "ready" && searching && (
        <TreeSearchResults
          folders={folders}
          leaves={documents}
          query={query}
          resultLabel={JOURNAL_TEXTS.results}
          renderLeaf={renderLeaf}
        />
      )}
      {status === "ready" && !searching && (
        <FolderTree
          folders={folders}
          leaves={documents}
          leafKind="document"
          expandedFolderIds={expandedFolderIds}
          onToggleFolder={toggleFolder}
          onExpandFolders={expandFolders}
          onMove={onMove}
          folderSummary={JOURNAL_TEXTS.summary}
          folderMenu={folderMenu}
          leafPortrait={portraitOf}
          leafIcon="book-open-text"
          labels={JOURNAL_TREE_LABELS}
          readOnly={!isGm}
          empty={
            <p className="border border-dashed border-white/15 px-4 py-10 text-center font-sans text-[15px] text-muted-strong">
              {isGm ? JOURNAL_TEXTS.emptyGm : JOURNAL_TEXTS.emptyPlayer}
            </p>
          }
          renderLeaf={renderLeaf}
        />
      )}
      {dialog?.type === "createDocument" && (
        <JournalDocumentDialog
          mode={{ type: "create", folderId: dialog.folderId }}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === "editDocument" && (
        <JournalDocumentDialog
          mode={{ type: "edit", documentId: dialog.documentId }}
          onClose={closeDialog}
        />
      )}
      {(dialog?.type === "access" || dialog?.type === "reveal") && (
        <JournalAudienceDialog
          mode={dialog.type}
          document={dialog.document}
          onClose={closeDialog}
          onRevealed={onRevealed}
        />
      )}
      {(dialog?.type === "createFolder" || dialog?.type === "renameFolder") && (
        <JournalFolderDialog
          title={dialog.type === "createFolder" ? JOURNAL_TEXTS.newFolder : JOURNAL_TEXTS.rename}
          submitLabel={dialog.type === "createFolder" ? JOURNAL_TEXTS.create : JOURNAL_TEXTS.save}
          initialName={dialog.type === "renameFolder" ? dialog.folder.name : ""}
          onSubmit={submitFolder}
          onClose={closeDialog}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title={deleting?.title ?? ""}
        message={deleting?.message ?? ""}
        confirmLabel={JOURNAL_TEXTS.remove}
        onConfirm={confirmDelete}
        onCancel={closeDialog}
      />
    </div>
  );
});
