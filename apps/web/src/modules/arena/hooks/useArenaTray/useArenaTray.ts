"use client";

import { useEffect, useMemo } from "react";

import { toMediaUrl } from "@/core/services/http";
import { ARENA_HINT_DELAY_MS, ARENA_HINT_KEY } from "@/modules/arena/arena.constants";
import { arenaHint, lacksOwnTokenName, ownTokenName } from "@/modules/arena/arena.utils";
import { loadLibrary } from "@/modules/library/services";
import { useSkeletonHintActions } from "@/modules/shell/providers";
import { useApp, useAppStoreApi } from "@/modules/shell/store";

import type { UseArenaTrayProps } from "./useArenaTray.types";

/**
 * The tray with the tokens a player controls, by the name of each sheet (the library loads when one is missing), and
 * the layout hint the next skeleton of the Arena uses.
 */
export function useArenaTray({
  isGm,
  view,
  ready,
  renderTokens,
  sceneName,
  sidebar,
}: UseArenaTrayProps) {
  const store = useAppStoreApi();
  const libraryCharacters = useApp((state) => state.library.characters);
  const { setHint } = useSkeletonHintActions();

  const trayTokens = useMemo(
    () =>
      renderTokens
        .filter((token) => !isGm && token.controllable && !token.party)
        .map(({ id, name, imageUrl, style, tone, hidden }) => {
          const token = view?.tokens.find((entry) => entry.id === id);
          return {
            id,
            name: ownTokenName(token, name, libraryCharacters),
            imageUrl: token?.imageThumbUrl ? toMediaUrl(token.imageThumbUrl) : imageUrl,
            style,
            tone,
            hidden,
          };
        }),
    [renderTokens, isGm, view, libraryCharacters],
  );

  const missingOwnName =
    !isGm && view !== null && lacksOwnTokenName(view.tokens, renderTokens, libraryCharacters);

  useEffect(() => {
    if (missingOwnName && store.getState().library.status !== "loading") void loadLibrary(store);
  }, [missingOwnName, store]);

  const trayCount = trayTokens.length;

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(
      () => setHint(ARENA_HINT_KEY, arenaHint(trayCount, sceneName, sidebar)),
      ARENA_HINT_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [ready, trayCount, sceneName, sidebar, setHint]);

  return trayTokens;
}
