import { accountEmailErrors, type AccountEmailError } from "@/core/controllers/accountEmail";
import { authErrors, type AuthError } from "@/core/controllers/auth";

export const AUTH_ERROR_STATUS: Record<AuthError, number> = {
  [authErrors.invalidInput]: 400,
  [authErrors.invalidCredentials]: 401,
  [authErrors.sessionNotFound]: 401,
  [authErrors.quickLoginDisabled]: 404,
  [authErrors.quickLoginMissing]: 404,
  [authErrors.invalidPasswordChange]: 400,
  [authErrors.wrongPassword]: 403,
  [authErrors.unexpected]: 500,
};

export const ACCOUNT_EMAIL_ERROR_STATUS: Record<AccountEmailError, number> = {
  [accountEmailErrors.invalidEmail]: 400,
  [accountEmailErrors.invalidEmailChange]: 400,
  [accountEmailErrors.wrongPassword]: 403,
  [accountEmailErrors.emailTaken]: 409,
  [accountEmailErrors.emailUnchanged]: 409,
  [accountEmailErrors.nothingToConfirm]: 409,
  [accountEmailErrors.invalidLink]: 400,
  [accountEmailErrors.invalidNewPassword]: 400,
  [accountEmailErrors.accountNotFound]: 404,
  [accountEmailErrors.mailFailed]: 503,
  [accountEmailErrors.mailDisabled]: 503,
  [accountEmailErrors.unexpected]: 500,
};
