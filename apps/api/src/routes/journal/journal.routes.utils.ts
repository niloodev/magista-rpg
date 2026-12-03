import { isErrorResult, type ControllerResult } from "@magista/shared";

import type { IJournalMutation, JournalError } from "@/core/controllers/journal";
import { broadcastJournalChanged } from "@/realtime";
import { sendResult, type AuthedResponse } from "@/routes/routes.utils";

import { JOURNAL_ERROR_STATUS } from "./journal.routes.constants";

/**
 * Answers a journal change with its value and tells the accounts that see the document to fetch it again;
 * returns the value (null on error).
 */
export function sendJournalChange<T>(
  res: AuthedResponse,
  result: ControllerResult<IJournalMutation<T>, JournalError>,
  successStatus = 200,
): T | null {
  if (isErrorResult(result)) {
    sendResult(res, result, JOURNAL_ERROR_STATUS);
    return null;
  }
  sendResult(
    res,
    { message: result.message, payload: result.payload.value },
    JOURNAL_ERROR_STATUS,
    successStatus,
  );
  broadcastJournalChanged(result.payload.change);
  return result.payload.value;
}
