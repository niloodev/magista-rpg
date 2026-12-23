import { isErrorResult, type ISession } from "@magista/shared";

import { apiRequest, UNAUTHORIZED_STATUS } from "@/core/services/http";

import type { SessionCheck } from "./checkSession.types";

/**
 * Whether this browser still has a valid session (used after the table connection was dropped or refused).
 */
export async function checkSession(): Promise<SessionCheck> {
  const result = await apiRequest<ISession>("/auth/me");
  if (!isErrorResult(result)) return "active";
  return result.status === UNAUTHORIZED_STATUS ? "expired" : "unknown";
}
