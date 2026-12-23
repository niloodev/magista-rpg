import { setTimeout as setTimeoutAsync } from "node:timers/promises";
import { isErrorResult } from "@magista/shared";

import { characterController } from "@/core/controllers/character";

import { ACCESS_RETRY_DELAYS_MS } from "../../realtime.constants";
import type { RealtimeSocket } from "../../realtime.types";
import { accountRoom, characterRoom } from "../../realtime.utils";
import { realtimeServer } from "../../emitter";

/**
 * Puts a player's socket in the room of every character the GM granted to their account. Access is
 * read again after joining, so a grant revoked in between does not leave the socket in that room.
 * When it cannot be read (database failing), it tries again a few times and then closes the connection: the client
 * reconnects by itself, instead of staying online without the updates of its sheets.
 */
export async function joinCharacterRooms(socket: RealtimeSocket): Promise<void> {
  const { accountId, role } = socket.data.member;
  for (const delay of [0, ...ACCESS_RETRY_DELAYS_MS]) {
    if (delay > 0) await setTimeoutAsync(delay);
    if (!socket.connected) return;
    const first = await characterController.listAccessibleIds({ accountId, role });
    if (isErrorResult(first)) continue;
    await socket.join(first.payload.map(characterRoom));
    const current = await characterController.listAccessibleIds({ accountId, role });
    const allowed = isErrorResult(current) ? [] : current.payload;
    for (const id of first.payload.filter((characterId) => !allowed.includes(characterId)))
      await socket.leave(characterRoom(id));
    if (isErrorResult(current)) continue;
    if (delay > 0) await resendCharacters(socket, allowed);
    return;
  }
  socket.conn.close();
}

/**
 * Sends the current sheets to a socket that entered their rooms late, for what changed before it was there.
 */
async function resendCharacters(socket: RealtimeSocket, characterIds: string[]): Promise<void> {
  for (const id of characterIds) {
    if (!socket.connected) return;
    const result = await characterController.getCharacter(socket.data.member, id);
    if (!isErrorResult(result))
      socket.emit("character:updated", { character: result.payload, origin: null });
  }
}

/**
 * Follows an access change on live sockets: accounts that lost the character leave its room, new ones join.
 */
export function syncCharacterAccess(
  characterId: string,
  previousAccountIds: string[],
  accountIds: string[],
): void {
  const room = characterRoom(characterId);
  const removed = previousAccountIds.filter((id) => !accountIds.includes(id));
  const added = accountIds.filter((id) => !previousAccountIds.includes(id));
  if (removed.length > 0) realtimeServer()?.in(removed.map(accountRoom)).socketsLeave(room);
  if (added.length > 0) realtimeServer()?.in(added.map(accountRoom)).socketsJoin(room);
}

/**
 * Drops every live socket that belongs to the account.
 */
export function disconnectAccount(accountId: string): void {
  realtimeServer()?.in(accountRoom(accountId)).disconnectSockets(true);
}
