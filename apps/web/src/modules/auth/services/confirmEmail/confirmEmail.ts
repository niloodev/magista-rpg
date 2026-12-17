import type { ControllerResult, IConfirmEmailInput } from "@magista/shared";

import { apiRequest } from "@/core/services/http";

/**
 * Confirms an account email with the one-time token of the email link.
 */
export function confirmEmail(input: IConfirmEmailInput): Promise<ControllerResult<null>> {
  return apiRequest<null>("/auth/email/confirm", { method: "POST", body: input });
}
