import type { ControllerResult, IForgotPasswordInput } from "@magista/shared";

import { apiRequest } from "@/core/services/http";

/**
 * Asks for a password reset link; the answer is the same whether the account exists or not.
 */
export function forgotPassword(input: IForgotPasswordInput): Promise<ControllerResult<null>> {
  return apiRequest<null>("/auth/password/forgot", { method: "POST", body: input });
}
