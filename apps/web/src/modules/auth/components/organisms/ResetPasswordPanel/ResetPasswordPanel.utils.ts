import { ACCOUNT_PASSWORD_MIN_LENGTH } from "@magista/shared";

import { RESET_PASSWORD_ERRORS } from "./ResetPasswordPanel.constants";
import type { IResetPasswordErrors } from "./ResetPasswordPanel.types";

/**
 * Checks the new password and its confirmation before calling the API (same minimum as the server schema).
 */
export function validateNewPassword(next: string, confirm: string): IResetPasswordErrors {
  const errors: IResetPasswordErrors = {};
  if (next.length < ACCOUNT_PASSWORD_MIN_LENGTH) errors.next = RESET_PASSWORD_ERRORS.tooShort;
  if (confirm !== next) errors.confirm = RESET_PASSWORD_ERRORS.mismatch;
  return errors;
}
