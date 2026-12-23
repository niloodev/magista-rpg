"use client";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { ShowcaseDialog } from "@/modules/showcase/components";
import { Button, Icon } from "@/shared/components/atoms";

import {
  ImageBrowser,
  ImageDetailsPanel,
  ImageLibraryDialogs,
  ImageLibraryHeader,
  ImageLibrarySkeleton,
} from "../../organisms";
import { useImageLibraryPage } from "./ImageLibraryPage.hook";

export function ImageLibraryPage() {
  const {
    ready,
    library,
    actions,
    uploads,
    folderId,
    onFolderChange,
    selectedIds,
    onSelect,
    imageMenu,
    current,
    detailsOpen,
    selectionCount,
    moveSelection,
    clearSelection,
    showcaseImage,
    openShowcase,
    closeShowcase,
  } = useImageLibraryPage();
  if (!ready) return <ImageLibrarySkeleton />;
  return (
    <main className="min-h-screen bg-void-900 px-4 py-10">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8">
        <ImageLibraryHeader />
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <ImageBrowser
            variant="page"
            library={library}
            uploads={uploads}
            actions={actions}
            folderId={folderId}
            onFolderChange={onFolderChange}
            selectedIds={selectedIds}
            onSelect={onSelect}
            imageMenu={imageMenu}
          />
          <ImageDetailsPanel
            image={current}
            folders={library.folders}
            actions={actions}
            onShowcase={openShowcase}
            modalOpen={detailsOpen}
            onClose={clearSelection}
          />
        </div>
      </div>
      {selectionCount > 1 && (
        <div
          role="region"
          aria-label={IMAGE_TEXTS.selected(selectionCount)}
          className="fixed bottom-6 left-1/2 z-30 flex -translate-x-1/2 flex-wrap items-center gap-3 border border-gold-400/50 bg-void-800/95 px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-md lite:backdrop-blur-none"
        >
          <span aria-live="polite" className="font-serif text-[15px] tracking-wide text-gold-200">
            {IMAGE_TEXTS.selected(selectionCount)}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={moveSelection}
            icon={<Icon name="folder-input" size={14} />}
          >
            {IMAGE_TEXTS.move}
          </Button>
          <Button variant="ghost" size="sm" onClick={clearSelection}>
            {IMAGE_TEXTS.clearSelection}
          </Button>
        </div>
      )}
      <ImageLibraryDialogs actions={actions} folders={library.folders} />
      {showcaseImage && <ShowcaseDialog image={showcaseImage} onClose={closeShowcase} />}
    </main>
  );
}
