"use client";

import type { KeyboardEvent } from "react";

import { arrowDelta } from "@/modules/arena/arena.utils";
import { useAppStoreApi } from "@/modules/shell/store";
import { useStableCallback } from "@/shared/hooks";

import type { UseArenaShortcutsProps } from "./useArenaShortcuts.types";

/**
 * The keys of the board: arrows, select all, copy and paste, the token menu, damage or healing, removing and zoom.
 */
export function useArenaShortcuts({
  controlsRef,
  tokenIds,
  selectedId,
  canRemove,
  nudge,
  copySelection,
  paste,
  openMenu,
  onChange,
  onRemove,
}: UseArenaShortcutsProps) {
  const store = useAppStoreApi();

  return useStableCallback((event: KeyboardEvent<HTMLDivElement>) => {
    const delta = arrowDelta(event.key);
    if (delta) {
      if (nudge(delta, event.shiftKey)) event.preventDefault();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
      event.preventDefault();
      store.getState().selectArenaTokens(tokenIds, "replace");
      return;
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "c") {
      if (copySelection()) event.preventDefault();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "v") {
      if (paste()) event.preventDefault();
      return;
    }
    if (
      (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) &&
      selectedId !== null
    ) {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      openMenu(selectedId, {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      });
      return;
    }
    if (event.key.toLowerCase() === "m" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (selectedId === null) return;
      event.preventDefault();
      onChange();
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && canRemove) {
      event.preventDefault();
      onRemove();
      return;
    }
    const actions: Record<string, (() => void) | undefined> = {
      "+": controlsRef.current?.zoomIn,
      "=": controlsRef.current?.zoomIn,
      "-": controlsRef.current?.zoomOut,
      "0": controlsRef.current?.fit,
      Escape: () => store.getState().selectArenaTokens([], "replace"),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  });
}
