import { GM_ROOM } from "@magista/shared";

import { accountRoom } from "../../realtime.utils";
import { realtimeServer } from "../../emitter";

/**
 * Tells the GM (and the given player accounts) that the character library changed, so they refetch it.
 */
export function broadcastLibraryChanged(accountIds: string[] = []): void {
  realtimeServer()
    ?.to([GM_ROOM, ...accountIds.map(accountRoom)])
    .emit("library:changed");
}

/**
 * Tells the GM tabs that the image library changed (they fetch it again).
 */
export function broadcastImagesChanged(): void {
  realtimeServer()?.to(GM_ROOM).emit("images:changed");
}
