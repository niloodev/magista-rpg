"use client";

import { isErrorResult } from "@magista/shared";
import { useCallback, useEffect, useMemo } from "react";

import {
  IMAGE_FRESH_MS,
  IMAGE_RECONNECT_FRESH_MS,
  IMAGE_RELOAD_DEBOUNCE_MS,
} from "@/modules/images/images.constants";
import { fetchImageLibrary } from "@/modules/images/services";
import { currentAccountId, useApp, useAppStoreApi } from "@/modules/shell/store";
import { useTableSocket } from "@/modules/table/providers";

const loadSeqs = new WeakMap<object, number>();

/**
 * Fetches the library into the store; only the newest request of a store is applied (an older answer arriving
 * late never overwrites a newer list).
 */
async function loadImageLibrary(store: ReturnType<typeof useAppStoreApi>): Promise<void> {
  const seq = (loadSeqs.get(store) ?? 0) + 1;
  loadSeqs.set(store, seq);
  store.getState().startImageLibraryLoad();
  const accountId = currentAccountId(store.getState());
  const result = await fetchImageLibrary();
  if (loadSeqs.get(store) !== seq || accountId !== currentAccountId(store.getState())) return;
  if (isErrorResult(result)) store.getState().failImageLibraryLoad(result.error);
  else store.getState().finishImageLibraryLoad(result.payload);
}

/**
 * The GM image library, kept fresh while mounted: fetched on mount unless it arrived moments ago (the data
 * already loaded stays on screen meanwhile) and again, debounced, on every `images:changed`. `enabled: false`
 * (a player) never asks.
 */
export function useImageLibrary({ enabled = true }: { enabled?: boolean } = {}) {
  const store = useAppStoreApi();
  const socket = useTableSocket();
  const status = useApp((state) => state.imageLibrary.status);
  const error = useApp((state) => state.imageLibrary.error);
  const images = useApp((state) => state.imageLibrary.images);
  const folders = useApp((state) => state.imageLibrary.folders);
  const load = useCallback(() => loadImageLibrary(store), [store]);

  useEffect(() => {
    if (!enabled) return;
    const { status: current, loadedAt } = store.getState().imageLibrary;
    if (current === "ready" && Date.now() - loadedAt < IMAGE_FRESH_MS) return;
    void load();
  }, [enabled, load, store]);

  useEffect(() => {
    if (!socket || !enabled) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onChange = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void load(), IMAGE_RELOAD_DEBOUNCE_MS);
    };
    const onConnect = () => {
      if (Date.now() - store.getState().imageLibrary.loadedAt > IMAGE_RECONNECT_FRESH_MS)
        onChange();
    };
    socket.on("images:changed", onChange);
    socket.on("connect", onConnect);
    return () => {
      if (timer) clearTimeout(timer);
      socket.off("images:changed", onChange);
      socket.off("connect", onConnect);
    };
  }, [socket, enabled, load, store]);

  const reload = useCallback(() => void load(), [load]);

  return useMemo(
    () => ({ status, error, images, folders, reload }),
    [status, error, images, folders, reload],
  );
}

/**
 * Loads the library once when nothing has loaded it yet (fields that only read it, without listening to
 * changes); several fields mounting together fetch it a single time.
 */
export function useEnsureImageLibrary() {
  const store = useAppStoreApi();
  const images = useApp((state) => state.imageLibrary.images);
  const folders = useApp((state) => state.imageLibrary.folders);

  useEffect(() => {
    const { status } = store.getState().imageLibrary;
    if (status !== "idle" && status !== "error") return;
    void loadImageLibrary(store);
  }, [store]);

  return { images, folders };
}
