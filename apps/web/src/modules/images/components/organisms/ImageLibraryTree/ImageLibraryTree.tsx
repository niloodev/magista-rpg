"use client";

import { memo } from "react";

import { IMAGE_ACCEPT, IMAGE_TEXTS, IMAGE_TREE_LABELS } from "@/modules/images/images.constants";
import { FolderTree } from "@/modules/library/components";
import { ShowcaseDialog } from "@/modules/showcase/components";
import { Button, Icon, Input } from "@/shared/components/atoms";

import { ImageLibraryTreeSkeleton, UploadQueue } from "../../molecules";
import { ImageLibraryDialogs } from "../ImageLibraryDialogs";
import { useImageLibraryTree } from "./ImageLibraryTree.hook";
import type { ImageLibraryTreeProps } from "./ImageLibraryTree.types";
import { ImageTreeLeaf } from "./subcomponents";

/**
 * "Imagens" tab of the Arena sidebar (GM): upload and new folder, search, and the library tree. Clicking an
 * image shows it to the players; dragging it onto the map creates a token with it.
 */
export const ImageLibraryTree = memo(function ImageLibraryTree(props: ImageLibraryTreeProps) {
  const {
    library,
    actions,
    uploads,
    expandedFolderIds,
    toggleFolder,
    expandFolders,
    onMove,
    menuFor,
    renderLeaf,
    portraitOf,
    query,
    setQuery,
    treeImages,
    folderSummary,
    results,
    resultCount,
    hasMore,
    showMore,
    fileInput,
    openFiles,
    onFilesChosen,
    newFolder,
    openShowcase,
    showcaseImage,
    closeShowcase,
  } = useImageLibraryTree(props);
  return (
    <div className="@container flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          size="sm"
          onClick={openFiles}
          icon={<Icon name="upload" size={14} />}
          className="shrink-0 grow whitespace-nowrap"
        >
          {IMAGE_TEXTS.upload}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={newFolder}
          icon={<Icon name="folder-plus" size={14} />}
          className="shrink-0 grow whitespace-nowrap"
        >
          {IMAGE_TEXTS.newFolder}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept={IMAGE_ACCEPT}
          multiple
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
          onChange={onFilesChosen}
        />
      </div>
      <p className="font-sans text-xs text-muted-strong">
        {props.onDropImage ? IMAGE_TEXTS.tokenHint : IMAGE_TEXTS.noScene}
      </p>
      <Input
        type="search"
        aria-label={IMAGE_TEXTS.searchLabel}
        placeholder={IMAGE_TEXTS.search}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <UploadQueue uploads={uploads.uploads} onDismiss={uploads.dismiss} />
      {actions.notice && (
        <p
          role="status"
          className="flex items-start justify-between gap-3 border-l-2 border-primary bg-black/40 px-3 py-2 font-sans text-sm text-accent-text"
        >
          {actions.notice}
          <button
            type="button"
            onClick={actions.dismissNotice}
            aria-label={IMAGE_TEXTS.notice}
            className="shrink-0 cursor-pointer text-muted-strong hover:text-foreground"
          >
            <Icon name="x" size={14} aria-hidden="true" />
          </button>
        </p>
      )}
      {(library.status === "idle" || library.status === "loading") && (
        <ImageLibraryTreeSkeleton announce={false} />
      )}
      {library.status === "error" && (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 border border-destructive/40 border-l-2 border-l-destructive bg-black/40 px-4 py-3 font-sans text-sm text-error"
        >
          <span className="flex items-center gap-2">
            <Icon name="circle-x" size={16} aria-hidden="true" />
            {library.error}
          </span>
          <Button variant="secondary" size="sm" onClick={library.reload}>
            {IMAGE_TEXTS.retry}
          </Button>
        </div>
      )}
      {library.status === "ready" && results && (
        <>
          <p aria-live="polite" className="font-sans text-xs text-muted-strong">
            {IMAGE_TEXTS.results(resultCount)}
          </p>
          <ul className="space-y-2">
            {results.map((image) => (
              <li key={image.id}>
                <ImageTreeLeaf image={image} onOpen={openShowcase} menuFor={menuFor} />
              </li>
            ))}
          </ul>
        </>
      )}
      {library.status === "ready" && !results && (
        <FolderTree
          folders={library.folders}
          leaves={treeImages}
          leafKind="image"
          expandedFolderIds={expandedFolderIds}
          onToggleFolder={toggleFolder}
          onExpandFolders={expandFolders}
          onMove={onMove}
          folderSummary={folderSummary}
          folderMenu={actions.folderMenu}
          leafPortrait={portraitOf}
          leafIcon="image"
          labels={IMAGE_TREE_LABELS}
          empty={
            <p className="border border-dashed border-white/15 px-4 py-10 text-center font-sans text-[15px] text-muted-strong">
              {IMAGE_TEXTS.empty}
            </p>
          }
          renderLeaf={renderLeaf}
          freeAxis={Boolean(props.onDropImage)}
          onDropOutside={props.onDropImage}
          outsidePreview={props.dropPreview}
        />
      )}
      {library.status === "ready" && hasMore && (
        <Button variant="ghost" size="sm" onClick={showMore} icon={<Icon name="plus" size={14} />}>
          {IMAGE_TEXTS.showMore}
        </Button>
      )}
      <ImageLibraryDialogs actions={actions} folders={library.folders} />
      {showcaseImage && <ShowcaseDialog image={showcaseImage} onClose={closeShowcase} />}
    </div>
  );
});
