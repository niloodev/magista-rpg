"use client";

import { isErrorResult } from "@magista/shared";
import { useCallback } from "react";

import { fetchJournal } from "@/modules/journal/services";
import { useAppStoreApi } from "@/modules/shell/store";

/**
 * Loads the journal this account sees into the store (an older answer arriving late is ignored).
 */
export function useJournalLoader() {
  const store = useAppStoreApi();
  return useCallback(async () => {
    const seq = store.getState().startJournalLoad();
    const result = await fetchJournal();
    if (isErrorResult(result)) store.getState().failJournalLoad(seq, result.error);
    else store.getState().finishJournalLoad(seq, result.payload);
  }, [store]);
}
