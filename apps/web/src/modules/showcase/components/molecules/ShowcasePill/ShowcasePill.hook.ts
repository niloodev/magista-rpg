"use client";

import { useState } from "react";

import { toMediaUrl } from "@/core/services/http";
import { SHOWCASE_TEXTS } from "@/modules/showcase/showcase.constants";
import { stopShowcase } from "@/modules/showcase/services";
import { useApp } from "@/modules/shell/store";
import { useTableSocket } from "@/modules/table/providers";

/**
 * What the GM is showing to the table, with "Ver de novo" (opens the viewer here) and "Parar para todos".
 */
export function useShowcasePill() {
  const socket = useTableSocket();
  const active = useApp((state) => state.showcase.active);
  const openShowcase = useApp((state) => state.openShowcase);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stop = async () => {
    if (!active || pending) return;
    setPending(true);
    const result = await stopShowcase(socket, active.id);
    setPending(false);
    setError(result.ok ? null : result.error);
  };

  return {
    active,
    title: active?.title || SHOWCASE_TEXTS.untitled,
    thumbUrl: toMediaUrl(active?.thumbUrl ?? active?.imageUrl ?? null),
    pending,
    error,
    reopen: () => active && openShowcase(active),
    stop: () => void stop(),
  };
}
