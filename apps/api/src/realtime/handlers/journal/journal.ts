import { isErrorResult } from "@magista/shared";

import { journalController } from "@/core/controllers/journal";

import { ROLL_THROTTLED_ERROR } from "../../realtime.constants";
import type { RealtimeSocket } from "../../realtime.types";
import { gateFor } from "../../realtime.utils";
import type { IJournalHandlerDeps } from "./journal.types";

/**
 * Journal reveal: the GM opens a document for the table (or some players), granting them access. Shares the
 * per-account table throttle.
 */
export function registerJournalHandlers(
  socket: RealtimeSocket,
  { onRevealed }: IJournalHandlerDeps,
): void {
  socket.on("journal:reveal", async (request, ack) => {
    if (typeof ack !== "function") return;
    const { accountId, role } = socket.data.member;
    if (!gateFor(accountId)()) return ack({ error: ROLL_THROTTLED_ERROR });
    const result = await journalController.reveal({ accountId, role }, request);
    if (isErrorResult(result)) return ack(result);
    ack({ message: result.message, payload: result.payload.revealed });
    onRevealed(result.payload);
  });
}
