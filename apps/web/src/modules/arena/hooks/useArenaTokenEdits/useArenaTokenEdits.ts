"use client";

import {
  ARENA_TOKEN_SIZE_MAX,
  ARENA_TOKEN_SIZE_MIN,
  clampToMap,
  isErrorResult,
  type IArenaPoint,
  type IArenaTokenPatch,
  type IMoveArenaTokenInput,
  WORLD_PARTY_ID,
} from "@magista/shared";
import { useCallback } from "react";

import {
  ARENA_MOVED_LABEL,
  ARENA_NUDGE_STEP,
  ARENA_NUDGE_STEP_LARGE,
} from "@/modules/arena/arena.constants";
import type { IArenaSizeUpdate } from "@/modules/arena/arena.types";
import { roundPoint, tokenDisplayName } from "@/modules/arena/arena.utils";
import { deleteArenaTokens, moveArenaTokens, updateArenaTokens } from "@/modules/arena/services";
import { useTableSocket } from "@/modules/shell/realtime";
import { useAppStoreApi } from "@/modules/shell/store";
import { useStableCallback } from "@/shared/hooks";

import type { UseArenaTokenEditsProps } from "./useArenaTokenEdits.types";

/**
 * Moves, resizes, hides and removes tokens. A move or a size shows at once and is confirmed by the server; a refused
 * one loads the scene again and shows why. Arrow steps and typed sizes are gathered before they are sent.
 */
export function useArenaTokenEdits({
  isGm,
  edits,
  load,
  renderTokens,
  selectedTokens,
  selectedTokenIds,
  boundsRef,
  moveParty,
  onAnnounce,
  onError,
}: UseArenaTokenEditsProps) {
  const socket = useTableSocket();
  const store = useAppStoreApi();

  const commitMoves = useCallback(
    async (moves: IMoveArenaTokenInput[]) => {
      if (moves.length === 0) return;
      const all = moves.map((move) => ({ ...move, ...roundPoint(move) }));
      edits.settleNudges(all.map((move) => move.tokenId));
      const party = all.find((move) => move.tokenId === WORLD_PARTY_ID);
      if (party) void moveParty(party);
      const rounded = all.filter((move) => move.tokenId !== WORLD_PARTY_ID);
      if (rounded.length === 0) return;
      store.getState().placeArenaTokens(rounded);
      const movedIds = rounded.map((move) => move.tokenId);
      edits.moves.hold(movedIds);
      const result = await moveArenaTokens(socket, { moves: rounded });
      edits.moves.release(movedIds);
      if (!result.ok) {
        onError(result.error);
        void load();
        return;
      }
      store
        .getState()
        .placeArenaTokens(
          result.tokens
            .filter((token) => !edits.isMoving(token.id))
            .map(({ id, x, y }) => ({ tokenId: id, x, y })),
        );
      onError(null);
      if (result.refused.length > 0) void load();
      const [first] = result.tokens;
      if (first) onAnnounce(ARENA_MOVED_LABEL(tokenDisplayName(first, isGm), result.tokens.length));
    },
    [socket, store, load, isGm, moveParty, edits, onAnnounce, onError],
  );

  const saveTokens = useCallback(
    async (patches: IArenaTokenPatch[]) => {
      const sizes = edits.takeSizes();
      const byId = new Map((sizes ?? []).map((patch) => [patch.id, patch]));
      for (const patch of patches) byId.set(patch.id, { ...byId.get(patch.id), ...patch });
      const merged = [...byId.values()];
      store.getState().patchArenaTokens(merged);
      const sizedIds = merged.flatMap((patch) => (patch.size === undefined ? [] : [patch.id]));
      edits.sizes.hold(sizedIds);
      const result = await updateArenaTokens(merged);
      edits.sizes.release(sizedIds);
      if (isErrorResult(result)) {
        onError(result.error);
        void load();
      }
    },
    [store, load, edits, onError],
  );

  const onResize = useCallback(
    (updates: IArenaSizeUpdate[]) => void saveTokens(updates),
    [saveTokens],
  );

  const onSizeChange = useStableCallback((size: number | null) => {
    if (size === null || selectedTokens.length === 0) return;
    const clamped = Math.min(Math.max(size, ARENA_TOKEN_SIZE_MIN), ARENA_TOKEN_SIZE_MAX);
    const patches = selectedTokens.map((token) => ({ id: token.id, size: clamped }));
    store.getState().patchArenaTokens(patches);
    edits.resize(patches, (sizes) => void saveTokens(sizes));
  });

  const removeSelected = async () => {
    edits.takeSizes();
    const ids = selectedTokens.map((token) => token.id);
    if (ids.length === 0) return;
    const result = await deleteArenaTokens(ids);
    if (isErrorResult(result)) {
      onError(result.error);
      void load();
      return;
    }
    store.getState().selectArenaTokens([], "replace");
  };

  const nudgeSelected = (delta: IArenaPoint, large: boolean) => {
    const selected = new Set(selectedTokenIds);
    const movable = renderTokens.filter((token) => selected.has(token.id) && token.controllable);
    if (movable.length === 0) return false;
    const step = large ? ARENA_NUDGE_STEP_LARGE : ARENA_NUDGE_STEP;
    const moves = movable.map((token) => {
      const from = edits.nudgeOf(token.id) ?? token;
      return {
        tokenId: token.id,
        ...clampToMap(
          { x: from.x + delta.x * step, y: from.y + delta.y * step },
          boundsRef.current,
        ),
      };
    });
    const party = moves.find((move) => move.tokenId === WORLD_PARTY_ID);
    if (party) store.getState().applyWorldParty({ x: party.x, y: party.y });
    store.getState().placeArenaTokens(moves.filter((move) => move.tokenId !== WORLD_PARTY_ID));
    edits.nudge(moves, (steps) => void commitMoves(steps));
    return true;
  };

  return { commitMoves, saveTokens, onResize, onSizeChange, removeSelected, nudgeSelected };
}
