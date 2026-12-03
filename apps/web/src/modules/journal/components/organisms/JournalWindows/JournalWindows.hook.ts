"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import {
  JOURNAL_TEXTS,
  JOURNAL_WINDOW_LAYOUT,
  JOURNAL_WINDOW_MIN_SIZE,
} from "@/modules/journal/journal.constants";
import { defaultJournalWindowRect, parseJournalWindowRect } from "@/modules/journal/journal.utils";
import { useJournalSync } from "@/modules/journal/hooks";
import { useApp, useAppStoreApi } from "@/modules/shell/store";
import { clampWindowRect, type IWindowRect } from "@/shared/components/organisms";

import type { IJournalWindow, JournalWindowsProps } from "./JournalWindows.types";

const storageKey = (id: string) => `${JOURNAL_WINDOW_LAYOUT.storagePrefix}${id}`;

function readSaved(id: string): IWindowRect | null {
  try {
    return parseJournalWindowRect(window.localStorage.getItem(storageKey(id)));
  } catch {
    return null;
  }
}

/**
 * Document windows over the Arena (they also keep the Arena's journal fresh, whatever tab is open): the open ones
 * come from the store; each keeps its place in the DOM and in the cascade while open (bringing one to the front
 * only changes its z-index), starts between the panels (or where it was last time on this device) and saves
 * its position and size on release.
 */
export function useJournalWindows({ panels }: JournalWindowsProps) {
  const store = useAppStoreApi();
  useJournalSync();
  const open = useApp((state) => state.journal.windows);
  const slots = useApp((state) => state.journal.windowSlots);
  const documents = useApp((state) => state.journal.library.documents);
  const [rects, setRects] = useState<Record<string, IWindowRect>>({});
  const saved = useRef(new Map<string, IWindowRect | null>());

  const windows = useMemo<IJournalWindow[]>(
    () =>
      open
        .map((id, stack) => ({
          id,
          name: documents.find((document) => document.id === id)?.name ?? JOURNAL_TEXTS.title,
          slot: slots[id] ?? stack,
          zIndex: JOURNAL_WINDOW_LAYOUT.zBase + stack,
        }))
        .sort((a, b) => a.slot - b.slot),
    [open, slots, documents],
  );

  const rectOf = useCallback(
    (id: string, index: number): IWindowRect => {
      const current = rects[id];
      if (current) return current;
      const viewport = { width: window.innerWidth, height: window.innerHeight };
      if (!saved.current.has(id)) saved.current.set(id, readSaved(id));
      const stored = saved.current.get(id) ?? null;
      return stored
        ? clampWindowRect(stored, viewport, JOURNAL_WINDOW_MIN_SIZE, JOURNAL_WINDOW_LAYOUT.minTop)
        : defaultJournalWindowRect(index, panels, viewport);
    },
    [rects, panels],
  );

  const onRectChange = useCallback((id: string, rect: IWindowRect, commit: boolean) => {
    setRects((current) => ({ ...current, [id]: rect }));
    if (!commit) return;
    try {
      window.localStorage.setItem(storageKey(id), JSON.stringify(rect));
    } catch {
      return;
    }
  }, []);

  return {
    windows,
    rectOf,
    onRectChange,
    onActivate: (id: string) => store.getState().openJournalWindow(id),
    onClose: (id: string) => store.getState().closeJournalWindow(id),
  };
}
