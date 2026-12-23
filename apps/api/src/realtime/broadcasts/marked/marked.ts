import { GM_ROOM, isErrorResult, type IMarkedShare } from "@magista/shared";

import {
  buildMarkedController,
  type IMarkedAudience,
  type IMarkedProposalPayload,
  type IMarkedResolutionPayload,
} from "@/core/controllers/marked";

import type { RealtimeSocket } from "../../realtime.types";
import { accountRoom, characterRoom } from "../../realtime.utils";
import { realtimeServer } from "../../emitter";

/**
 * Someone can answer for the character right now: a player with access (in its room) or the GM.
 */
async function isCharacterAttended(characterId: string): Promise<boolean> {
  const io = realtimeServer();
  if (!io) return false;
  const sockets = await io.in([characterRoom(characterId), GM_ROOM]).fetchSockets();
  return sockets.length > 0;
}

export const markedController = buildMarkedController(isCharacterAttended);

function markedRooms({ characterIds }: IMarkedAudience): string[] {
  return [...new Set(characterIds)].map(characterRoom).concat(GM_ROOM);
}

export function broadcastMarkedProposal({ proposal, characterIds }: IMarkedProposalPayload): void {
  realtimeServer()?.to(markedRooms({ characterIds })).emit("marked:proposal", proposal);
}

export function broadcastMarkedResolved({
  resolution,
  characterIds,
}: IMarkedResolutionPayload): void {
  realtimeServer()?.to(markedRooms({ characterIds })).emit("marked:resolved", resolution);
}

export function broadcastMarkedShare(share: IMarkedShare | null, audience: IMarkedAudience): void {
  realtimeServer()?.to(markedRooms(audience)).emit("marked:share", share);
}

/**
 * Sends the active Marca share and the pending proposal to a socket that just connected (only what it may see),
 * so a tab that reconnects mid-proposal is not left with a stale one.
 */
export async function sendCurrentShare(socket: RealtimeSocket): Promise<void> {
  const { accountId, role } = socket.data.member;
  const result = await markedController.current({ accountId, role });
  if (!isErrorResult(result)) socket.emit("marked:share", result.payload);
  const proposal = await markedController.pendingFor({ accountId, role });
  if (proposal) socket.emit("marked:proposal", proposal);
}

/**
 * Sends each account the Marca share it may see now (after its access to characters changed).
 */
export async function refreshMarkedShare(accountIds: string[]): Promise<void> {
  for (const accountId of accountIds) {
    const result = await markedController.current({ accountId, role: "PLAYER" });
    if (!isErrorResult(result))
      realtimeServer()?.to(accountRoom(accountId)).emit("marked:share", result.payload);
  }
}

/**
 * Follows a character that lost the Marca or was deleted: its pending proposal is cancelled, the share it
 * started ends, and every Marcado gets the share that is still active. A character that gained the Marca
 * just receives the active share.
 */
export async function syncMarkedCharacter(characterId: string): Promise<void> {
  try {
    const released = await markedController.release(characterId);
    if (released.resolution) {
      broadcastMarkedResolved({
        resolution: released.resolution,
        characterIds: released.involvedIds,
      });
    }
    broadcastMarkedShare(released.share, released);
    if (!released.stillMarked)
      realtimeServer()?.to(characterRoom(characterId)).emit("marked:share", null);
  } catch (error) {
    console.error("syncMarkedCharacter failed:", error);
  }
}
