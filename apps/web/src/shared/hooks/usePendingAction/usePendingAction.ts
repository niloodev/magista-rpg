"use client";

import { useRef, useState } from "react";

/**
 * Runs an action that may take a while: `pending` while it does, and a second call meanwhile is ignored.
 */
export function usePendingAction(action: () => void | Promise<void>) {
  const running = useRef(false);
  const [pending, setPending] = useState(false);
  const run = async () => {
    if (running.current) return;
    const result = action();
    if (!(result instanceof Promise)) return;
    running.current = true;
    setPending(true);
    try {
      await result;
    } finally {
      running.current = false;
      setPending(false);
    }
  };
  return { pending, run: () => void run() };
}
