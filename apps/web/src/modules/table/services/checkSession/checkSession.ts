import { isErrorResult, type ISession } from "@magista/shared";

import { apiRequest, UNAUTHORIZED_STATUS } from "@/core/services/http";
import { SESSION_CHECK_TIMEOUT_MS } from "@/modules/table/table.constants";

import type { SessionCheck } from "./checkSession.types";

/**
 * Whether this browser still has a valid session, and whose (used after the table connection was dropped or refused).
 * An answer that takes too long counts as unknown.
 */
export async function checkSession(): Promise<SessionCheck> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), SESSION_CHECK_TIMEOUT_MS);
  });
  const result = await Promise.race([apiRequest<ISession>("/auth/me"), timeout]);
  clearTimeout(timer);
  if (!result) return { status: "unknown" };
  if (!isErrorResult(result)) return { status: "active", session: result.payload };
  return { status: result.status === UNAUTHORIZED_STATUS ? "expired" : "unknown" };
}
