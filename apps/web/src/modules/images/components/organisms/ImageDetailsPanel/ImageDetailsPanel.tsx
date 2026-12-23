"use client";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { Icon } from "@/shared/components/atoms";
import { Modal } from "@/shared/components/molecules";
import { useIsDesktopViewport } from "@/shared/hooks/useIsDesktopViewport";

import type { ImageDetailsPanelProps } from "./ImageDetailsPanel.types";
import { ImageDetails } from "./subcomponents";

/**
 * Details of the selected image in the library page: a side panel from 1024px, a modal below that (where the
 * panel would end up after the whole grid).
 */
export function ImageDetailsPanel({
  image,
  modalOpen,
  onClose,
  ...actions
}: ImageDetailsPanelProps) {
  const isDesktop = useIsDesktopViewport();
  if (!isDesktop)
    return (
      <Modal open={modalOpen} onClose={onClose} title={IMAGE_TEXTS.details}>
        {image && <ImageDetails image={image} {...actions} />}
      </Modal>
    );
  return (
    <aside
      aria-label={IMAGE_TEXTS.details}
      className="border border-white/10 bg-black/40 p-4 lg:sticky lg:top-4"
    >
      {image ? (
        <ImageDetails image={image} {...actions} />
      ) : (
        <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-center">
          <Icon name="images" size={28} aria-hidden="true" className="text-muted-strong" />
          <p className="font-sans text-[15px] text-muted-strong">{IMAGE_TEXTS.noSelection}</p>
        </div>
      )}
    </aside>
  );
}
