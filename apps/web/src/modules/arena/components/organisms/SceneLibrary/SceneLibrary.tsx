"use client";

import { memo } from "react";

import { SCENE_TEXTS, SCENE_TREE_LABELS } from "@/modules/arena/arena.constants";
import { FolderTree, TreeSearchResults } from "@/shared/components/organisms";
import { Button, Icon, Input } from "@/shared/components/atoms";
import { ConfirmDialog, Notice } from "@/shared/components/molecules";

import { SceneLibrarySkeleton, WorldMapRow } from "../../molecules";
import { SceneBoardDialog } from "../SceneBoardDialog";
import { SceneFormDialog } from "../SceneFormDialog";
import { useSceneLibrary } from "./SceneLibrary.hook";
import type { SceneLibraryProps } from "./SceneLibrary.types";

export const SceneLibrary = memo(function SceneLibrary(props: SceneLibraryProps) {
  const {
    status,
    error,
    scenes,
    folders,
    expandedFolderIds,
    query,
    setQuery,
    searching,
    toggleFolder,
    expandFolders,
    onMove,
    folderSummary,
    folderMenu,
    renderLeaf,
    portraitOf,
    dialog,
    closeDialog,
    newScene,
    newFolder,
    notice,
    dismissNotice,
    submitScene,
    submitFolder,
    submitRename,
    submitMap,
    submitBoard,
    confirmDelete,
    retry,
  } = useSceneLibrary(props);
  return (
    <div className="@container flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          size="sm"
          onClick={newScene}
          icon={<Icon name="map" size={14} />}
          className="shrink-0 grow whitespace-nowrap"
        >
          {SCENE_TEXTS.newScene}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={newFolder}
          icon={<Icon name="folder-plus" size={14} />}
          className="shrink-0 grow whitespace-nowrap"
        >
          {SCENE_TEXTS.newFolder}
        </Button>
      </div>
      <WorldMapRow {...props.world} />
      <Input
        type="search"
        aria-label={SCENE_TEXTS.searchLabel}
        placeholder={SCENE_TEXTS.search}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {notice && <Notice onDismiss={dismissNotice}>{notice}</Notice>}
      {(status === "idle" || status === "loading") && <SceneLibrarySkeleton announce={false} />}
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
            Tentar de novo
          </Button>
        </div>
      )}
      {status === "ready" && searching && (
        <TreeSearchResults
          folders={folders}
          leaves={scenes}
          query={query}
          resultLabel={SCENE_TEXTS.results}
          rootLabel={SCENE_TREE_LABELS.rootIdle}
          renderLeaf={renderLeaf}
        />
      )}
      {status === "ready" && !searching && (
        <FolderTree
          folders={folders}
          leaves={scenes}
          leafKind="scene"
          expandedFolderIds={expandedFolderIds}
          onToggleFolder={toggleFolder}
          onExpandFolders={expandFolders}
          onMove={onMove}
          folderSummary={folderSummary}
          folderMenu={folderMenu}
          leafPortrait={portraitOf}
          leafIcon="map"
          labels={SCENE_TREE_LABELS}
          empty={
            <p className="border border-dashed border-white/15 px-4 py-10 text-center font-sans text-[15px] text-muted-strong">
              {SCENE_TEXTS.emptyLibrary}
            </p>
          }
          renderLeaf={renderLeaf}
        />
      )}
      {dialog?.type === "createScene" && (
        <SceneFormDialog
          title={SCENE_TEXTS.newScene}
          submitLabel={SCENE_TEXTS.create}
          nameLabel={SCENE_TEXTS.sceneName}
          withMap
          onSubmit={submitScene}
          onClose={closeDialog}
        />
      )}
      {(dialog?.type === "createFolder" || dialog?.type === "renameFolder") && (
        <SceneFormDialog
          title={dialog.type === "createFolder" ? SCENE_TEXTS.newFolder : SCENE_TEXTS.rename}
          submitLabel={dialog.type === "createFolder" ? SCENE_TEXTS.create : SCENE_TEXTS.save}
          nameLabel={SCENE_TEXTS.folderName}
          initialName={dialog.type === "renameFolder" ? dialog.folder.name : ""}
          withMap={false}
          onSubmit={submitFolder}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === "renameScene" && (
        <SceneFormDialog
          title={SCENE_TEXTS.rename}
          submitLabel={SCENE_TEXTS.save}
          nameLabel={SCENE_TEXTS.sceneName}
          initialName={dialog.scene.name}
          withMap={false}
          onSubmit={submitRename}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === "changeMap" && (
        <SceneFormDialog
          title={SCENE_TEXTS.changeMap}
          submitLabel={SCENE_TEXTS.save}
          nameLabel={null}
          withMap
          mapRequired
          currentMapPath={dialog.scene.mapUrl}
          onSubmit={submitMap}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === "board" && (
        <SceneBoardDialog scene={dialog.scene} onSubmit={submitBoard} onClose={closeDialog} />
      )}
      <ConfirmDialog
        open={dialog?.type === "deleteScene" || dialog?.type === "deleteFolder"}
        title={
          dialog?.type === "deleteScene"
            ? SCENE_TEXTS.deleteSceneTitle(dialog.scene.name)
            : dialog?.type === "deleteFolder"
              ? SCENE_TEXTS.deleteFolderTitle(dialog.folder.name)
              : ""
        }
        message={
          dialog?.type === "deleteFolder"
            ? SCENE_TEXTS.deleteFolderMessage
            : SCENE_TEXTS.deleteSceneMessage
        }
        confirmLabel={SCENE_TEXTS.remove}
        onConfirm={confirmDelete}
        onCancel={closeDialog}
      />
    </div>
  );
});
