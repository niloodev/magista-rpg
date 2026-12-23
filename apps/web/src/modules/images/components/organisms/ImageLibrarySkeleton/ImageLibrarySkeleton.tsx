import { IMAGE_FILTERS, IMAGE_TEXTS } from "@/modules/images/images.constants";
import { Icon, Input, Text } from "@/shared/components/atoms";
import { ButtonSkeleton, SkeletonRegion } from "@/shared/components/molecules";

import { ImageGridSkeleton } from "../../molecules";
import { ImageLibraryHeader } from "../ImageLibraryHeader";

/**
 * Loading state of the library page while the session loads: the real header, the toolbar copies inert,
 * the grid placeholder and the empty details panel.
 */
export function ImageLibrarySkeleton() {
  return (
    <main className="min-h-screen bg-void-900 px-4 py-10">
      <SkeletonRegion
        label={IMAGE_TEXTS.title}
        className="mx-auto flex w-full max-w-7xl flex-col gap-8"
      >
        <ImageLibraryHeader inert />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex flex-col gap-4" inert>
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-[12rem] flex-1">
                <Input
                  type="search"
                  aria-label={IMAGE_TEXTS.searchLabel}
                  placeholder={IMAGE_TEXTS.search}
                  readOnly
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <ButtonSkeleton
                  label={IMAGE_TEXTS.upload}
                  variant="primary"
                  size="sm"
                  icon="upload"
                />
                <ButtonSkeleton
                  label={IMAGE_TEXTS.newFolder}
                  variant="secondary"
                  size="sm"
                  icon="folder-plus"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <span className="px-1 font-serif text-[15px] tracking-wide text-gold-300">
                {IMAGE_TEXTS.root}
              </span>
              <span className="flex flex-wrap gap-1.5">
                {IMAGE_FILTERS.map((option, index) => (
                  <span
                    key={option.value}
                    className={`flex min-h-8 items-center border px-3 font-sans text-xs font-semibold tracking-[0.08em] uppercase ${index === 0 ? "border-gold-400 bg-gold-400/10 text-gold-300" : "border-white/10 bg-black/40 text-muted-strong"}`}
                  >
                    {option.label}
                  </span>
                ))}
              </span>
            </div>
            <ImageGridSkeleton folders={2} />
          </div>
          <aside className="hidden min-h-48 flex-col items-center justify-center gap-3 border border-white/10 bg-black/40 p-4 text-center lg:flex">
            <Icon name="images" size={28} aria-hidden="true" className="text-muted-strong" />
            <Text variant="body" className="text-muted-strong">
              {IMAGE_TEXTS.noSelection}
            </Text>
          </aside>
        </div>
      </SkeletonRegion>
    </main>
  );
}
