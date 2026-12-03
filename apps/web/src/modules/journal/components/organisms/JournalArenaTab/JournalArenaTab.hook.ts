"use client";

import { useCallback } from "react";

import { useAppStoreApi } from "@/modules/shell/store";

/**
 * In the Arena a document opens in a floating window (or comes to the front when already open).
 */
export function useJournalArenaTab() {
  const store = useAppStoreApi();
  const open = useCallback(
    (documentId: string) => store.getState().openJournalWindow(documentId),
    [store],
  );
  return { open };
}
