import type { z } from "zod";

import type {
  accountEmailSchema,
  changeEmailInputSchema,
  changePasswordInputSchema,
  confirmEmailInputSchema,
  forgotPasswordInputSchema,
  loginInputSchema,
  resetPasswordInputSchema,
  sessionSchema,
} from "./auth.schemas";

export type ILoginInput = z.infer<typeof loginInputSchema>;

export type ISession = z.infer<typeof sessionSchema>;

export type IChangePasswordInput = z.infer<typeof changePasswordInputSchema>;

export type IAccountEmail = z.infer<typeof accountEmailSchema>;

export type IChangeEmailInput = z.infer<typeof changeEmailInputSchema>;

export type IForgotPasswordInput = z.infer<typeof forgotPasswordInputSchema>;

export type IConfirmEmailInput = z.infer<typeof confirmEmailInputSchema>;

export type IResetPasswordInput = z.infer<typeof resetPasswordInputSchema>;
