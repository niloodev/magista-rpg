"use client";

import { useCallback, useMemo, useRef, useState } from "react";

/**
 * Which image fields of a form are still sending a file to the library: the form waits for them before saving
 * (closing it would cancel the upload and save without the image). Each field gets a stable handler.
 */
export function useBusyFields() {
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const handlers = useRef(new Map<string, (sending: boolean) => void>());

  const busyHandler = useCallback((key: string) => {
    const known = handlers.current.get(key);
    if (known) return known;
    const handler = (sending: boolean) =>
      setBusy((current) => {
        if (current.has(key) === sending) return current;
        const next = new Set(current);
        if (sending) next.add(key);
        else next.delete(key);
        return next;
      });
    handlers.current.set(key, handler);
    return handler;
  }, []);

  return useMemo(() => ({ busy: busy.size > 0, busyHandler }), [busy, busyHandler]);
}
