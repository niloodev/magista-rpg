"use client";

import { toMediaUrl } from "@/core/services/http";
import { journalImageShowcase } from "@/modules/journal/journal.utils";
import { useAppStoreApi } from "@/modules/shell/store";

import type { JournalDocumentViewProps } from "./JournalDocumentView.types";

/**
 * Image of the document (the light version when there is one) and the full screen viewer to zoom into it.
 */
export function useJournalDocumentView({ document }: JournalDocumentViewProps) {
  const store = useAppStoreApi();
  const image = document.image;
  return {
    imageUrl: image ? toMediaUrl(image.displayUrl ?? image.url) : null,
    ratio: image ? `${image.width} / ${image.height}` : undefined,
    viewImage: () => {
      const showcase = journalImageShowcase(document);
      if (showcase) store.getState().openShowcase(showcase);
    },
  };
}
