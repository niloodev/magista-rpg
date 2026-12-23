import { GM_ROOM, ROLL_REVEAL_DELAY_MS, TABLE_ROOM } from "@magista/shared";

import {
  arenaTurnController,
  type IArenaTurnDelivery,
  type IArenaTurnPendingDelivery,
} from "@/core/controllers/arenaTurn";

import { realtimeServer } from "../../emitter";

/**
 * Sends a turn order: the whole order to the GM and, for the live scene, the players' copy (without hidden
 * tokens) to everyone else.
 */
export function broadcastTurnOrder({ gm, table }: IArenaTurnDelivery): void {
  realtimeServer()?.to(GM_ROOM).emit("arena:turns", gm);
  if (table) realtimeServer()?.to(TABLE_ROOM).except(GM_ROOM).emit("arena:turns", table);
}

/**
 * Delivers again the turn order of scenes whose tokens were hidden, shown or removed (the players' copy follows
 * what they may see).
 */
export async function refreshTurnOrders(sceneIds: Iterable<string>): Promise<void> {
  for (const sceneId of new Set(sceneIds)) {
    try {
      const delivery = await arenaTurnController.delivery(sceneId);
      if (delivery) broadcastTurnOrder(delivery);
    } catch (error) {
      console.error("refreshTurnOrders failed:", error);
    }
  }
}

export function emitTurnPending({ sceneId, gm, table }: IArenaTurnPendingDelivery): void {
  const revealInMs = ROLL_REVEAL_DELAY_MS;
  realtimeServer()?.to(GM_ROOM).emit("arena:turn-pending", { sceneId, tokenIds: gm, revealInMs });
  if (table && table.length > 0) {
    realtimeServer()
      ?.to(TABLE_ROOM)
      .except(GM_ROOM)
      .emit("arena:turn-pending", { sceneId, tokenIds: table, revealInMs });
  }
}
