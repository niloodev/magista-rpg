import type { ControllerResult, IAccountEmail, IChangeEmailInput } from "@magista/shared";

import { apiRequest } from "@/core/services/http";

/**
 * Registers a new email for the signed-in account; it only counts after the link sent to it is confirmed.
 */
export function changeEmail(input: IChangeEmailInput): Promise<ControllerResult<IAccountEmail>> {
  return apiRequest<IAccountEmail>("/auth/email", { method: "PUT", body: input });
}
