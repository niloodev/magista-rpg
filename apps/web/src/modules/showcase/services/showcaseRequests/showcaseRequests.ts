import {
  isErrorResult,
  type ControllerResult,
  type IAccount,
  type IShowcase,
  type IShowcaseRequest,
} from "@magista/shared";

import { apiRequest } from "@/core/services/http";
import type { TableSocket } from "@/core/services/socket";
import { SHOWCASE_TEXTS } from "@/modules/showcase/showcase.constants";
import { TABLE_ACK_TIMEOUT_MS } from "@/modules/table/table.constants";

type ShowcaseResult = { ok: true; showcase: IShowcase } | { ok: false; error: string };

/**
 * Shows a library image to the table or to chosen players (GM); every viewer opens through `showcase:open`.
 */
export async function showImage(
  socket: TableSocket | null,
  request: IShowcaseRequest,
): Promise<ShowcaseResult> {
  if (!socket?.connected) return { ok: false, error: SHOWCASE_TEXTS.offline };
  try {
    const result = await socket.timeout(TABLE_ACK_TIMEOUT_MS).emitWithAck("showcase:show", request);
    return isErrorResult(result)
      ? { ok: false, error: result.error }
      : { ok: true, showcase: result.payload };
  } catch {
    return { ok: false, error: SHOWCASE_TEXTS.offline };
  }
}

/**
 * Closes the image being shown for everyone who sees it (GM).
 */
export async function stopShowcase(
  socket: TableSocket | null,
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!socket?.connected) return { ok: false, error: SHOWCASE_TEXTS.offline };
  try {
    const result = await socket.timeout(TABLE_ACK_TIMEOUT_MS).emitWithAck("showcase:stop", { id });
    return isErrorResult(result) ? { ok: false, error: result.error } : { ok: true };
  } catch {
    return { ok: false, error: SHOWCASE_TEXTS.offline };
  }
}

/**
 * Accounts of the table (GM), to choose the players who see an image.
 */
export function fetchShowcaseAccounts(): Promise<ControllerResult<IAccount[]>> {
  return apiRequest<IAccount[]>("/accounts");
}
