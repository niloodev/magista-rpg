"use client";

import type { IJournalChangedEvent } from "@magista/shared";
import { useEffect } from "react";

import {
  JOURNAL_FOLDERS_STORAGE_KEY,
  JOURNAL_RELOAD_DEBOUNCE_MS,
} from "@/modules/journal/journal.constants";
import { useApp, useAppStoreApi } from "@/modules/shell/store";
import { useTableSocket } from "@/modules/table/providers";
import { useStoredFolders } from "@/shared/hooks";

import { useJournalLoader } from "../useJournalLoader";

/**
 * Keeps the journal of this page fresh, once per page (the Arena or the Jornal page): loads it, fetches the tree
 * again when it changes (changes close together become one fetch) and after a reconnection, and remembers the
 * open folders on this device.
 */
export function useJournalSync() {
  const store = useAppStoreApi();
  const socket = useTableSocket();
  const load = useJournalLoader();
  const status = useApp((state) => state.journal.library.status);
  const expandedFolderIds = useApp((state) => state.journal.expandedFolderIds);
  const setFolders = useApp((state) => state.setJournalFolders);

  useStoredFolders({
    storageKey: JOURNAL_FOLDERS_STORAGE_KEY,
    expandedFolderIds,
    ready: status === "ready",
    restore: setFolders,
  });

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const reload = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void load(), JOURNAL_RELOAD_DEBOUNCE_MS);
    };
    const onChanged = ({ tree }: IJournalChangedEvent) => {
      if (tree) reload();
    };
    const onConnect = () => {
      if (store.getState().journal.library.status !== "loading") reload();
    };
    socket.on("journal:changed", onChanged);
    socket.on("connect", onConnect);
    return () => {
      if (timer) clearTimeout(timer);
      socket.off("journal:changed", onChanged);
      socket.off("connect", onConnect);
    };
  }, [socket, load, store]);
}
