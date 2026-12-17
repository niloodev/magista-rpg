import type { ControllerResult, IResetPasswordInput } from "@magista/shared";

import { apiRequest } from "@/core/services/http";

/**
 * Sets a new password with the one-time token of the email link, ending every session of the account.
 */
export function resetPassword(input: IResetPasswordInput): Promise<ControllerResult<null>> {
  return apiRequest<null>("/auth/password/reset", { method: "POST", body: input });
}
