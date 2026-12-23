import type { ControllerResult, IResetPassword } from "@magista/shared";

import { apiRequest } from "@/core/services/http";

/**
 * Generates a new password for a player account (GM only); it comes back only in this response and ends every
 * open session of that account.
 */
export function resetPassword(accountId: string): Promise<ControllerResult<IResetPassword>> {
  return apiRequest<IResetPassword>(`/accounts/${accountId}/password`, { method: "POST" });
}
