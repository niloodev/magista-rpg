"use client";

import { isErrorResult } from "@magista/shared";
import { useMemo } from "react";

import { ARENA_PREVIEW_TEXTS } from "@/modules/arena/arena.constants";
import { setArenaLiveScene } from "@/modules/arena/services";
import { useAppStoreApi } from "@/modules/shell/store";
import { useStableCallback } from "@/shared/hooks";

import type { UseArenaLiveProps } from "./useArenaLive.types";

/**
 * What the table sees against what the GM has open: previewing a scene or the world map, putting it live and going
 * back to the live one.
 */
export function useArenaLive({
  isGm,
  view,
  setWorldLive,
  previewWorld,
  onAnnounce,
  onError,
}: UseArenaLiveProps) {
  const store = useAppStoreApi();
  const showsWorld = Boolean(view?.world);
  const worldLive = view?.worldLive ?? false;
  const liveSceneId = worldLive ? null : (view?.activeSceneId ?? null);
  const viewingSceneId = view?.scene?.id ?? null;

  const onPreviewScene = useStableCallback((sceneId: string) =>
    store.getState().setArenaViewScene(sceneId === liveSceneId ? null : sceneId),
  );

  const onGoLive = async (sceneId: string) => {
    const result = await setArenaLiveScene(sceneId);
    if (isErrorResult(result)) {
      onError(result.error);
      return;
    }
    onError(null);
    store.getState().setArenaViewScene(null);
    onAnnounce(ARENA_PREVIEW_TEXTS.wentLive);
  };

  const broadcastLive = showsWorld
    ? worldLive
    : view?.scene
      ? view.scene.id === liveSceneId
      : false;
  const broadcastHasLive = worldLive || liveSceneId !== null;
  const broadcastShown = isGm && (Boolean(view?.scene) || showsWorld);
  const broadcast = useMemo(
    () => (broadcastShown ? { live: broadcastLive, hasLive: broadcastHasLive } : null),
    [broadcastShown, broadcastLive, broadcastHasLive],
  );

  const onGoLiveStable = useStableCallback((sceneId: string) => void onGoLive(sceneId));
  const onGoLiveViewed = useStableCallback(() => {
    if (showsWorld) void setWorldLive(true);
    else if (viewingSceneId) void onGoLive(viewingSceneId);
  });
  const onBackToLive = useStableCallback(() => store.getState().setArenaViewScene(null));
  const onWorldGoLive = useStableCallback(() => void setWorldLive(true));
  const onWorldReturn = useStableCallback(() => void setWorldLive(false));
  const canReturnToScene = worldLive && (view?.activeSceneId ?? null) !== null;
  const worldRow = useMemo(
    () => ({
      live: worldLive,
      viewing: showsWorld,
      canReturn: canReturnToScene,
      onPreview: previewWorld,
      onGoLive: onWorldGoLive,
      onReturn: onWorldReturn,
    }),
    [worldLive, showsWorld, canReturnToScene, previewWorld, onWorldGoLive, onWorldReturn],
  );

  return {
    liveSceneId,
    viewingSceneId,
    broadcast,
    worldRow,
    onPreviewScene,
    onGoLive: onGoLiveStable,
    onGoLiveViewed,
    onBackToLive,
  };
}
