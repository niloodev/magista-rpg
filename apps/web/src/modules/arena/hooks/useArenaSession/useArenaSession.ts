"use client";

import {
  ARENA_SCENE_NOT_FOUND_MESSAGE,
  isErrorResult,
  type IArenaSceneEvent,
  type IArenaToken,
  WORLD_PARTY_ID,
} from "@magista/shared";
import { useCallback, useEffect, useRef, useState } from "react";

import { ARENA_PREVIEW_TEXTS } from "@/modules/arena/arena.constants";
import { roundPoint } from "@/modules/arena/arena.utils";
import { fetchArena, moveArenaTokens, updateArenaTokens } from "@/modules/arena/services";
import { useTableSocket } from "@/modules/shell/realtime";
import { useApp, useAppStoreApi } from "@/modules/shell/store";

import type { UseArenaSessionProps } from "./useArenaSession.types";
import { createArenaEdits } from "./useArenaSession.utils";

/**
 * Loads what this account may see in the Arena and keeps it in step: loads again when the scene on view changes, when
 * the server asks and after a dropped connection, and follows the tokens created, changed and removed. What this tab
 * is still changing (`edits`) wins over what arrives; leaving the page sends what was still waiting.
 */
export function useArenaSession({ desktop, onError }: UseArenaSessionProps) {
  const socket = useTableSocket();
  const store = useAppStoreApi();
  const connection = useApp((state) => state.table.connection);
  const viewSceneId = useApp((state) => state.arena.viewSceneId);
  const [edits] = useState(createArenaEdits);
  const lostConnection = useRef(false);
  const loadSeq = useRef(0);
  const mounted = useRef(false);
  const shownViewScene = useRef(viewSceneId);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    const previewing = store.getState().arena.viewSceneId;
    store.getState().startArenaLoad();
    const result = await fetchArena(previewing ?? undefined);
    if (!mounted.current || seq !== loadSeq.current) return;
    if (isErrorResult(result)) {
      if (previewing && result.error === ARENA_SCENE_NOT_FOUND_MESSAGE) {
        onError(ARENA_PREVIEW_TEXTS.gone);
        store.getState().setArenaViewScene(null);
        return;
      }
      store.getState().failArenaLoad(result.error);
      return;
    }
    const before = store.getState().arena.view?.tokens ?? [];
    store.getState().finishArenaLoad(result.payload);
    const loaded = store.getState().arena.view?.tokens ?? [];
    const kept = edits.merge(loaded, before).filter((token, index) => token !== loaded[index]);
    if (kept.length > 0) store.getState().applyArenaTokens(kept);
    const party = edits.nudgeOf(WORLD_PARTY_ID);
    if (party) store.getState().applyWorldParty(party);
  }, [store, edits, onError]);

  useEffect(() => {
    if (!desktop) return;
    mounted.current = true;
    void load();
    return () => {
      mounted.current = false;
      const { moves, sizes } = edits.leave();
      if (sizes) void updateArenaTokens(sizes);
      if (moves.length > 0)
        void moveArenaTokens(socket, {
          moves: moves.map((move) => ({ ...move, ...roundPoint(move) })),
        });
      store.getState().resetArena();
    };
  }, [load, store, socket, desktop, edits]);

  useEffect(() => {
    if (shownViewScene.current === viewSceneId) return;
    shownViewScene.current = viewSceneId;
    if (mounted.current) void load();
  }, [viewSceneId, load]);

  useEffect(() => {
    if (connection === "disconnected") lostConnection.current = true;
    if (connection !== "connected" || !lostConnection.current) return;
    lostConnection.current = false;
    void load();
  }, [connection, load]);

  useEffect(() => {
    if (!socket) return;
    const { applyArenaToken, removeArenaToken, applyArenaTokens, removeArenaTokens } =
      store.getState();
    const current = () => store.getState().arena.view?.tokens ?? [];
    const onTokens = (tokens: IArenaToken[]) => applyArenaTokens(edits.merge(tokens, current()));
    const onToken = (token: IArenaToken) => {
      for (const kept of edits.merge([token], current())) applyArenaToken(kept);
    };
    const onScene = (event: IArenaSceneEvent) => {
      if (!event.libraryOnly) void load();
    };
    socket.on("arena:scene", onScene);
    socket.on("arena:token", onToken);
    socket.on("arena:token-removed", removeArenaToken);
    socket.on("arena:tokens", onTokens);
    socket.on("arena:tokens-removed", removeArenaTokens);
    return () => {
      socket.off("arena:scene", onScene);
      socket.off("arena:token", onToken);
      socket.off("arena:token-removed", removeArenaToken);
      socket.off("arena:tokens", onTokens);
      socket.off("arena:tokens-removed", removeArenaTokens);
    };
  }, [socket, store, load, edits]);

  return { load, edits };
}
