import type { ControllerResult, IAccountEmail } from "@magista/shared";

import { apiRequest } from "@/core/services/http";

/**
 * Sends the confirmation link again to the email still waiting.
 */
export function resendEmailConfirmation(): Promise<ControllerResult<IAccountEmail>> {
  return apiRequest<IAccountEmail>("/auth/email/resend", { method: "POST" });
}
