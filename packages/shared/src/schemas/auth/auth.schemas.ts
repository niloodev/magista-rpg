import { z } from "zod";

import {
  ACCOUNT_PASSWORD_MIN_LENGTH,
  accountRoleSchema,
  accountSchema,
  emailSchema,
} from "../account/account.schemas";

export const LOGIN_MAX_LENGTH = 64;

export const loginInputSchema = z.object({
  login: z.string().trim().min(1).max(LOGIN_MAX_LENGTH),
  password: z.string().min(1).max(256),
});

export const quickLoginInputSchema = z.object({ role: accountRoleSchema });

export const sessionSchema = z.object({ account: accountSchema });

export const PASSWORD_MAX_LENGTH = 256;

export const changePasswordInputSchema = z
  .object({
    currentPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH),
    newPassword: z.string().min(ACCOUNT_PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
  })
  .refine((input) => input.newPassword !== input.currentPassword, { path: ["newPassword"] });

export const changeEmailInputSchema = z.object({
  currentPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  email: emailSchema,
});

export const forgotPasswordInputSchema = z.object({ email: emailSchema });

/** One-time token of the email links: 32 random bytes in base64url. */
export const accountTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const confirmEmailInputSchema = z.object({ token: accountTokenSchema });

export const resetPasswordInputSchema = z.object({
  token: accountTokenSchema,
  newPassword: z.string().min(ACCOUNT_PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
});

export const accountEmailSchema = z.object({
  email: z.string().nullable(),
  verified: z.boolean(),
  pendingEmail: z.string().nullable(),
});

export const PASSWORD_RESET_TTL_MINUTES = 30;

export const EMAIL_CONFIRM_TTL_HOURS = 24;

/** Web pages opened by the email links (the token goes in the URL fragment, never sent to a server). */
export const ACCOUNT_LINK_PATHS = {
  confirmEmail: "/confirmar-email",
  resetPassword: "/redefinir-senha",
} as const;
