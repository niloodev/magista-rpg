import { GM_ROOM, TABLE_ROOM } from "@magista/shared";

import type { IJournalChange, IJournalReveal } from "@/core/controllers/journal";

import { accountRoom } from "../../realtime.utils";
import { realtimeServer } from "../../emitter";
import { publishToTable } from "../feed";

/**
 * Tells the accounts that see a changed journal document (and the GM tabs) to fetch the journal again.
 */
export function broadcastJournalChanged({
  all,
  accountIds,
  documentIds,
  tree,
}: IJournalChange): void {
  realtimeServer()
    ?.to(all ? [TABLE_ROOM] : [GM_ROOM, ...accountIds.map(accountRoom)])
    .emit("journal:changed", {
      documentIds,
      tree,
    });
}

/**
 * Opens a revealed document for its audience (never the GM tab that revealed it), tells who gained access and
 * adds its feed card.
 */
export function broadcastJournalReveal({
  revealed,
  accountIds,
  card,
  change,
}: IJournalReveal): void {
  const rooms = accountIds ? accountIds.map(accountRoom) : [TABLE_ROOM];
  realtimeServer()?.to(rooms).except(GM_ROOM).emit("journal:open", revealed);
  broadcastJournalChanged(change);
  publishToTable(card, accountIds);
}
