"use client";

import {
  isErrorResult,
  type ControllerResult,
  type IJournalChangedEvent,
  type IJournalDocument,
} from "@magista/shared";
import { useEffect, useState } from "react";

import { fetchJournalDocument } from "@/modules/journal/services";
import { useTableSocket } from "@/modules/table/providers";
import type { LoadStatus } from "@/shared/types";

/**
 * Loads one document and fetches it again only when it changes (its text, image or access) and after a
 * reconnection. `initial` is a fresh copy already at hand (a reveal): it shows at once, without a fetch.
 */
export function useJournalDocument(documentId: string, initial: IJournalDocument | null = null) {
  const socket = useTableSocket();
  const [document, setDocument] = useState<IJournalDocument | null>(initial);
  const [status, setStatus] = useState<LoadStatus>(initial ? "ready" : "loading");
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [skipFirst] = useState(initial !== null);

  useEffect(() => {
    let latest = 0;
    let active = true;
    const apply = (result: ControllerResult<IJournalDocument>) => {
      if (isErrorResult(result)) {
        setStatus("error");
        setError(result.error);
        return;
      }
      setDocument(result.payload);
      setStatus("ready");
      setError(null);
    };
    const load = () => {
      const seq = ++latest;
      void fetchJournalDocument(documentId).then((result) => {
        if (active && seq === latest) apply(result);
      });
    };
    const onChanged = ({ documentIds }: IJournalChangedEvent) => {
      if (documentIds.includes(documentId)) load();
    };
    if (!skipFirst || attempt > 0) load();
    socket?.on("journal:changed", onChanged);
    socket?.on("connect", load);
    return () => {
      active = false;
      socket?.off("journal:changed", onChanged);
      socket?.off("connect", load);
    };
  }, [documentId, socket, attempt, skipFirst]);

  return { document, status, error, retry: () => setAttempt((value) => value + 1) };
}
