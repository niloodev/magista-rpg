import { GM_ROOM } from "@magista/shared";

import type { IShowcaseDelivery, IShowcaseShown } from "@/core/controllers/showcase";

import { audienceRooms } from "../../realtime.utils";
import { realtimeServer } from "../../emitter";
import { publishToTable } from "../feed";

/**
 * Opens a showcase for its audience (closing the one it replaced), tells the GM tabs and adds its feed card.
 */
export function broadcastShowcase({ showcase, accountIds, card, replaced }: IShowcaseShown): void {
  if (replaced)
    realtimeServer()
      ?.to(audienceRooms(replaced.accountIds))
      .emit("showcase:close", { id: replaced.showcase.id });
  realtimeServer()?.to(audienceRooms(accountIds)).emit("showcase:open", showcase);
  realtimeServer()?.to(GM_ROOM).emit("showcase:active", showcase);
  publishToTable(card, accountIds);
}

/**
 * Closes a showcase for everyone who saw it.
 */
export function closeShowcase({ showcase, accountIds }: IShowcaseDelivery): void {
  realtimeServer()?.to(audienceRooms(accountIds)).emit("showcase:close", { id: showcase.id });
  realtimeServer()?.to(GM_ROOM).emit("showcase:active", null);
}
