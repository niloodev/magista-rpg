import type { ControllerResult, IAccountEmail } from "@magista/shared";

import { apiRequest } from "@/core/services/http";

/**
 * Loads the email of the signed-in account and whether it is confirmed.
 */
export function fetchAccountEmail(): Promise<ControllerResult<IAccountEmail>> {
  return apiRequest<IAccountEmail>("/auth/email");
}
