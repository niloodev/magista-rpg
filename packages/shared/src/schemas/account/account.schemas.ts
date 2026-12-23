import { z } from "zod";

export const ACCOUNT_ROLES = ["PLAYER", "GM"] as const;

export const accountRoleSchema = z.enum(ACCOUNT_ROLES);

export const accountSchema = z.object({
  id: z.string(),
  login: z.string(),
  role: accountRoleSchema,
});

export const ACCOUNT_LOGIN_MIN_LENGTH = 2;

export const ACCOUNT_LOGIN_MAX_LENGTH = 64;

export const ACCOUNT_PASSWORD_MIN_LENGTH = 10;

export const EMAIL_MAX_LENGTH = 254;

/** Account email, stored trimmed and lowercased so it can be compared and kept unique. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(EMAIL_MAX_LENGTH));

export const createAccountInputSchema = z.object({
  login: z.string().trim().min(ACCOUNT_LOGIN_MIN_LENGTH).max(ACCOUNT_LOGIN_MAX_LENGTH),
  email: emailSchema,
  password: z.string().min(ACCOUNT_PASSWORD_MIN_LENGTH).max(256).optional(),
});

/** A new password generated for a player, shown to the GM only once. */
export const resetPasswordSchema = z.object({ login: z.string(), password: z.string() });

export const createdAccountSchema = z.object({
  account: accountSchema,
  password: z.string(),
  /** Whether the link that confirms the email went out. */
  confirmationSent: z.boolean(),
});
