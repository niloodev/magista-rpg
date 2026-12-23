import { isErrorResult } from "@magista/shared";

import { apiRequest, UNAUTHORIZED_STATUS } from "@/core/services/http";
import type { ServiceResult } from "@/shared/types";

import { LOGOUT_FAILED_ERROR } from "./logout.constants";
import type { LogoutDeps } from "./logout.types";

/**
 * Ends the session on the API and clears it locally. When the API could not end it, the person stays logged in and is
 * told, since the cookie would still open the table on this device.
 */
export async function logout({ setSession }: LogoutDeps): Promise<ServiceResult> {
  const result = await apiRequest<null>("/auth/logout", { method: "POST" });
  if (isErrorResult(result) && result.status !== UNAUTHORIZED_STATUS)
    return { ok: false, error: LOGOUT_FAILED_ERROR };
  setSession(null);
  return { ok: true };
}
