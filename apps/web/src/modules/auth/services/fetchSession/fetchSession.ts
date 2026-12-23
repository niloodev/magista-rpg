import { isErrorResult, type ISession } from "@magista/shared";

import { apiRequest, UNAUTHORIZED_STATUS } from "@/core/services/http";

import type { FetchSessionDeps } from "./fetchSession.types";

/**
 * Loads the current session from the API into the store (null when logged out). Any failure other than "no session"
 * (API restarting, network) leaves the session in error, to try again without sending the person to the login.
 */
export async function fetchSession({
  setSession,
  setSessionStatus,
}: FetchSessionDeps): Promise<void> {
  setSessionStatus("loading");
  const result = await apiRequest<ISession>("/auth/me");
  if (!isErrorResult(result)) setSession(result.payload);
  else if (result.status === UNAUTHORIZED_STATUS) setSession(null);
  else setSessionStatus("error");
}
