"use client";

import { usePathname } from "next/navigation";

import { ARENA_ROUTE, JOURNAL_TEXTS } from "@/modules/journal/journal.constants";
import { useApp, useAppStoreApi } from "@/modules/shell/store";

/**
 * The document in the spotlight (revealed by the GM or reopened from the feed). In the Arena it can move to a
 * floating window.
 */
export function useJournalSpotlight() {
  const store = useAppStoreApi();
  const spotlight = useApp((state) => state.journal.spotlight);
  const inArena = usePathname().startsWith(ARENA_ROUTE);
  const name = spotlight?.document?.name ?? spotlight?.title ?? JOURNAL_TEXTS.title;
  const close = () => store.getState().closeJournalSpotlight();
  return {
    spotlight,
    name,
    canOpenWindow: inArena,
    close,
    openInWindow: () => {
      if (!spotlight) return;
      store.getState().openJournalWindow(spotlight.documentId);
      close();
    },
  };
}
