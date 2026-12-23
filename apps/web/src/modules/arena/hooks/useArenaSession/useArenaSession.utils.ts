import type {
  IArenaPoint,
  IArenaToken,
  IArenaTokenPatch,
  IMoveArenaTokenInput,
} from "@magista/shared";

import { ARENA_NUDGE_COMMIT_MS, ARENA_SIZE_COMMIT_MS } from "@/modules/arena/arena.constants";
import { createTokenHolds, keepLocalEdits } from "@/modules/arena/arena.utils";

/**
 * What this tab changed on the tokens and the server has not confirmed yet: arrow steps and sizes still being
 * gathered, and the moves and sizes on their way. What the server sends meanwhile does not touch that spot or size.
 */
export function createArenaEdits() {
  const nudges = new Map<string, IArenaPoint>();
  const moves = createTokenHolds();
  const sizes = createTokenHolds();
  let waitingSizes: IArenaTokenPatch[] | null = null;
  let nudgeTimer: ReturnType<typeof setTimeout> | undefined;
  let sizeTimer: ReturnType<typeof setTimeout> | undefined;

  const isMoving = (id: string) => nudges.has(id) || moves.has(id);
  const waitingMoves = (): IMoveArenaTokenInput[] =>
    [...nudges].map(([tokenId, point]) => ({ tokenId, ...point }));

  /** The sizes still being gathered, which then wait no more. */
  const takeSizes = () => {
    clearTimeout(sizeTimer);
    const taken = waitingSizes;
    waitingSizes = null;
    return taken;
  };

  return {
    moves,
    sizes,
    isMoving,
    takeSizes,
    /** Where the arrows already took a token whose steps are still being gathered. */
    nudgeOf: (id: string) => nudges.get(id),
    /** What the server sent, keeping the spot and the size this tab is changing. */
    merge: (incoming: IArenaToken[], current: IArenaToken[]) =>
      keepLocalEdits(incoming, current, {
        moving: isMoving,
        sizing: (id) => sizes.has(id) || (waitingSizes?.some((patch) => patch.id === id) ?? false),
      }),
    /** Gathers arrow steps; `commit` gets every gathered spot once the keys rest. */
    nudge: (steps: IMoveArenaTokenInput[], commit: (moves: IMoveArenaTokenInput[]) => void) => {
      for (const { tokenId, x, y } of steps) nudges.set(tokenId, { x, y });
      clearTimeout(nudgeTimer);
      nudgeTimer = setTimeout(() => commit(waitingMoves()), ARENA_NUDGE_COMMIT_MS);
    },
    /** These tokens are being sent: their steps no longer wait. */
    settleNudges: (ids: string[]) => {
      for (const id of ids) nudges.delete(id);
      if (nudges.size === 0) clearTimeout(nudgeTimer);
    },
    /** Gathers sizes; `commit` gets them once the field rests. */
    resize: (patches: IArenaTokenPatch[], commit: (patches: IArenaTokenPatch[]) => void) => {
      const changed = new Set(patches.map((patch) => patch.id));
      waitingSizes = [
        ...(waitingSizes ?? []).filter((patch) => !changed.has(patch.id)),
        ...patches,
      ];
      clearTimeout(sizeTimer);
      sizeTimer = setTimeout(() => {
        const taken = takeSizes();
        if (taken) commit(taken);
      }, ARENA_SIZE_COMMIT_MS);
    },
    /** The page is closing: stops waiting and hands over what still has to be sent. */
    leave: () => {
      clearTimeout(nudgeTimer);
      const waiting = { moves: waitingMoves(), sizes: takeSizes() };
      nudges.clear();
      return waiting;
    },
  };
}

export type ArenaEdits = ReturnType<typeof createArenaEdits>;
