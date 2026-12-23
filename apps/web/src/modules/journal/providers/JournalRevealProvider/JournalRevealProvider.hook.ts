"use client";

import type { IJournalRevealed } from "@magista/shared";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { useApp, useAppStoreApi } from "@/modules/shell/store";
import { useTableSocket } from "@/modules/shell/realtime";
import { POPOUT_ROUTE_PREFIX } from "@/shared/routes";

/**
 * Opens the documents the GM reveals to this account in the spotlight (popout windows never do: the main tab
 * already shows it).
 */
export function useJournalRevealProvider() {
  const socket = useTableSocket();
  const store = useAppStoreApi();
  const popout = usePathname().startsWith(POPOUT_ROUTE_PREFIX);
  const open = useApp((state) => state.journal.spotlight !== null);

  useEffect(() => {
    if (!socket || popout) return;
    const onOpen = ({ document }: IJournalRevealed) =>
      store.getState().openJournalSpotlight({
        documentId: document.id,
        title: document.name,
        document,
        revealed: true,
      });
    socket.on("journal:open", onOpen);
    return () => {
      socket.off("journal:open", onOpen);
    };
  }, [socket, store, popout]);

  return { showSpotlight: !popout && open };
}
