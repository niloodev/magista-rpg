"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { POPOUT_ROUTE_PREFIX } from "@/modules/showcase/showcase.constants";
import { useApp, useAppStoreApi } from "@/modules/shell/store";
import { useTableSocket } from "@/modules/table/providers";

/**
 * Wires the showcase events of this tab: images the GM shows open the viewer (popout windows only open it from
 * their feed, the main tab already shows them), a stop closes it, and the GM tabs track what is being shown.
 */
export function useShowcaseProvider() {
  const socket = useTableSocket();
  const store = useAppStoreApi();
  const pathname = usePathname();
  const popout = pathname.startsWith(POPOUT_ROUTE_PREFIX);
  const isGm = useApp((state) => state.session.data?.account.role === "GM");

  useEffect(() => {
    if (!socket) return;
    const { openShowcase, closeShowcase, setActiveShowcase } = store.getState();
    const onOpen = popout ? () => undefined : openShowcase;
    const onClose = ({ id }: { id: string }) => closeShowcase(id);
    socket.on("showcase:open", onOpen);
    socket.on("showcase:close", onClose);
    socket.on("showcase:active", setActiveShowcase);
    return () => {
      socket.off("showcase:open", onOpen);
      socket.off("showcase:close", onClose);
      socket.off("showcase:active", setActiveShowcase);
    };
  }, [socket, store, popout]);

  return { showPill: isGm && !popout };
}
