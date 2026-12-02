"use client";

import { IMAGE_ACCEPT, IMAGE_FILTERS, IMAGE_TEXTS } from "@/modules/images/images.constants";
import { Button, Icon, Input } from "@/shared/components/atoms";
import { SkeletonRegion } from "@/shared/components/molecules";

import {
  IMAGE_GRID_CLASS,
  ImageFolderTile,
  ImageGridSkeleton,
  ImageTile,
  UploadQueue,
} from "../../molecules";
import { FILTER_CLASS } from "./ImageBrowser.constants";
import { useImageBrowser } from "./ImageBrowser.hook";
import type { ImageBrowserProps } from "./ImageBrowser.types";

/**
 * Explorer of the image library (the page and the picker): search, filters, upload and new folder on top,
 * the breadcrumb, then folders and images in a grid that grows as it scrolls. Files dropped anywhere on it go
 * to the open folder.
 */
export function ImageBrowser(props: ImageBrowserProps) {
  const {
    groupId,
    query,
    setQuery,
    filter,
    setFilter,
    searching,
    crumbs,
    folderTiles,
    tiles,
    total,
    hasMore,
    sentinel,
    fileInput,
    openFiles,
    onFilesChosen,
    newFolder,
    dragging,
    dropLabel,
    dropHandlers,
    emptyLabel,
  } = useImageBrowser(props);
  const {
    library,
    uploads,
    actions,
    selectedIds,
    onSelect,
    onActivate,
    onFolderChange,
    imageMenu,
  } = props;
  return (
    <div className="@container relative flex min-w-0 flex-col gap-4" {...dropHandlers}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[12rem] flex-1">
          <Input
            type="search"
            aria-label={IMAGE_TEXTS.searchLabel}
            placeholder={IMAGE_TEXTS.search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={openFiles}
            icon={<Icon name="upload" size={14} />}
          >
            {IMAGE_TEXTS.upload}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={newFolder}
            icon={<Icon name="folder-plus" size={14} />}
          >
            {IMAGE_TEXTS.newFolder}
          </Button>
        </div>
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
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {searching ? (
          <p className="font-serif text-[15px] tracking-wide text-label">
            {IMAGE_TEXTS.results(total)}
          </p>
        ) : (
          <nav aria-label={IMAGE_TEXTS.folder} className="min-w-0">
            <ol className="flex flex-wrap items-center gap-1 font-serif text-[15px] tracking-wide">
              {crumbs.map((crumb, index) => (
                <li key={crumb.id ?? "root"} className="flex min-w-0 items-center gap-1">
                  {index > 0 && (
                    <Icon
                      name="chevron-right"
                      size={14}
                      aria-hidden="true"
                      className="shrink-0 text-muted-strong"
                    />
                  )}
                  {crumb.current ? (
                    <span aria-current="page" className="truncate px-1 text-gold-300">
                      {crumb.name}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onFolderChange(crumb.id)}
                      className="flex min-h-8 cursor-pointer items-center truncate px-1 text-muted-strong transition-colors hover:text-foreground"
                    >
                      {crumb.name}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <fieldset className="flex flex-wrap gap-1.5">
          <legend className="sr-only">{IMAGE_TEXTS.filters}</legend>
          {IMAGE_FILTERS.map((option) => (
            <label key={option.value} className={FILTER_CLASS}>
              <input
                type="radio"
                name={`${groupId}-filter`}
                value={option.value}
                checked={filter === option.value}
                onChange={() => setFilter(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </fieldset>
      </div>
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
        <SkeletonRegion label={IMAGE_TEXTS.title}>
          <ImageGridSkeleton folders={2} />
        </SkeletonRegion>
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
      {library.status === "ready" && (
        <>
          {folderTiles.length === 0 && tiles.length === 0 ? (
            <p className="border border-dashed border-white/15 px-4 py-12 text-center font-sans text-[15px] text-muted-strong">
              {emptyLabel}
            </p>
          ) : (
            <ul className={IMAGE_GRID_CLASS} aria-label={IMAGE_TEXTS.title}>
              {folderTiles.map(({ folder, summary }) => (
                <li key={folder.id}>
                  <ImageFolderTile
                    folder={folder}
                    summary={summary}
                    onOpen={onFolderChange}
                    menuFor={actions.folderMenu}
                  />
                </li>
              ))}
              {tiles.map(({ image, thumbUrl, disabledReason }) => (
                <li key={image.id}>
                  <ImageTile
                    image={image}
                    thumbUrl={thumbUrl}
                    selected={selectedIds.includes(image.id)}
                    disabledReason={disabledReason}
                    onSelect={onSelect}
                    onActivate={onActivate}
                    menuFor={imageMenu}
                  />
                </li>
              ))}
            </ul>
          )}
          {hasMore && (
            <div ref={sentinel} className="h-px" aria-hidden="true">
              <span className="sr-only">{IMAGE_TEXTS.loadMore}</span>
            </div>
          )}
        </>
      )}
      {dragging && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-primary/70 bg-black/70"
        >
          <span className="flex items-center gap-2 font-serif text-lg tracking-wide text-accent-text">
            <Icon name="upload" size={20} />
            {dropLabel}
          </span>
        </div>
      )}
    </div>
  );
}
