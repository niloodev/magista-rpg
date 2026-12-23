"use client";

import { useCallback, useEffect } from "react";

import { flushSheet } from "@/modules/sheet/services";
import { unsavedSheetIds } from "@/modules/sheet/store";
import { useApp, useAppStoreApi } from "@/modules/shell/store";

/**
 * Protects the unsaved edits of every sheet of this tab, including the ones already closed: asks before the tab is
 * closed, saves when it is hidden and sends again what is pending whenever the table connects.
 */
export function useSheetDraftsProvider() {
  const store = useAppStoreApi();
  const connected = useApp((state) => state.table.connection === "connected");
  const unsaved = useApp((state) => unsavedSheetIds(state.sheets).length > 0);

  const flushAll = useCallback(() => {
    for (const id of unsavedSheetIds(store.getState().sheets)) void flushSheet(store, id);
  }, [store]);

  useEffect(() => {
    if (connected) flushAll();
  }, [connected, flushAll]);

  useEffect(() => {
    if (!unsaved) return;
    const onHide = () => {
      if (document.visibilityState === "hidden") flushAll();
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (unsavedSheetIds(store.getState().sheets).length === 0) return;
      event.preventDefault();
      flushAll();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [unsaved, flushAll, store]);
}
