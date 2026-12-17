import { isErrorResult } from "@magista/shared";
import { Router, type CookieOptions } from "express";

import { accountEmailController } from "@/core/controllers/accountEmail";
import {
  changePassword,
  isQuickLoginEnabled,
  login,
  logout,
  quickLogin,
} from "@/core/controllers/auth";
import { SESSION_COOKIE_NAME, SESSION_TTL_SECONDS } from "@/core/services/auth";
import { getEnv } from "@/core/services/env";
import {
  confirmationEmailRateLimit,
  emailLinkIpRateLimit,
  forgotPasswordIpRateLimit,
  forgotPasswordRateLimit,
  loginIpRateLimit,
  loginRateLimit,
  passwordChangeRateLimit,
  requireAuth,
} from "@/middlewares";
import { disconnectAccount } from "@/realtime";
import { sendResult, type AuthedResponse } from "@/routes/routes.utils";

import { ACCOUNT_EMAIL_ERROR_STATUS, AUTH_ERROR_STATUS } from "./auth.routes.constants";

function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: getEnv().COOKIE_SECURE,
    path: "/",
    maxAge: SESSION_TTL_SECONDS * 1000,
  };
}

export const authRoutes = Router();

authRoutes.post("/login", loginIpRateLimit, loginRateLimit, async (req, res) => {
  const result = await login(req.body);
  if (isErrorResult(result)) {
    res.status(AUTH_ERROR_STATUS[result.error]).json(result);
    return;
  }
  res.cookie(SESSION_COOKIE_NAME, result.payload.token, sessionCookieOptions());
  res.json({ message: result.message, payload: result.payload.session });
});

if (isQuickLoginEnabled()) {
  authRoutes.post("/quick-login", loginIpRateLimit, async (req, res) => {
    const result = await quickLogin(req.body, req.socket.remoteAddress);
    if (isErrorResult(result)) {
      res.status(AUTH_ERROR_STATUS[result.error]).json(result);
      return;
    }
    res.cookie(SESSION_COOKIE_NAME, result.payload.token, sessionCookieOptions());
    res.json({ message: result.message, payload: result.payload.session });
  });
}

authRoutes.get("/me", requireAuth, (_req, res: AuthedResponse) => {
  res.json({ message: "Sessão ativa", payload: res.locals.auth.session });
});

authRoutes.post("/logout", requireAuth, async (_req, res: AuthedResponse) => {
  const { accountId } = res.locals.auth;
  const result = await logout(accountId);
  disconnectAccount(accountId);
  res.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
  if (isErrorResult(result)) {
    res.status(AUTH_ERROR_STATUS[result.error]).json(result);
    return;
  }
  res.json(result);
});

authRoutes.put(
  "/password",
  requireAuth,
  passwordChangeRateLimit,
  async (req, res: AuthedResponse) => {
    const { accountId, session } = res.locals.auth;
    const result = await changePassword(accountId, req.body);
    res.set("Cache-Control", "no-store");
    if (isErrorResult(result)) {
      res.status(AUTH_ERROR_STATUS[result.error]).json(result);
      return;
    }
    disconnectAccount(accountId);
    res.cookie(SESSION_COOKIE_NAME, result.payload.token, sessionCookieOptions());
    res.json({ message: result.message, payload: session });
  },
);

authRoutes.get("/email", requireAuth, async (_req, res: AuthedResponse) => {
  res.set("Cache-Control", "no-store");
  const result = await accountEmailController.getEmail(res.locals.auth.accountId);
  sendResult(res, result, ACCOUNT_EMAIL_ERROR_STATUS);
});

authRoutes.put(
  "/email",
  requireAuth,
  passwordChangeRateLimit,
  confirmationEmailRateLimit,
  async (req, res: AuthedResponse) => {
    res.set("Cache-Control", "no-store");
    const result = await accountEmailController.changeEmail(res.locals.auth.accountId, req.body);
    sendResult(res, result, ACCOUNT_EMAIL_ERROR_STATUS);
  },
);

authRoutes.post(
  "/email/resend",
  requireAuth,
  confirmationEmailRateLimit,
  async (_req, res: AuthedResponse) => {
    res.set("Cache-Control", "no-store");
    const result = await accountEmailController.resendConfirmation(res.locals.auth.accountId);
    sendResult(res, result, ACCOUNT_EMAIL_ERROR_STATUS);
  },
);

authRoutes.post("/email/confirm", emailLinkIpRateLimit, async (req, res) => {
  const result = await accountEmailController.confirmEmail(req.body);
  sendResult(res, result, ACCOUNT_EMAIL_ERROR_STATUS);
});

authRoutes.post(
  "/password/forgot",
  forgotPasswordIpRateLimit,
  forgotPasswordRateLimit,
  async (req, res) => {
    const result = await accountEmailController.requestPasswordReset(req.body);
    sendResult(res, result, ACCOUNT_EMAIL_ERROR_STATUS);
  },
);

authRoutes.post("/password/reset", emailLinkIpRateLimit, async (req, res) => {
  const result = await accountEmailController.resetPassword(req.body);
  if (isErrorResult(result)) {
    res.status(ACCOUNT_EMAIL_ERROR_STATUS[result.error]).json(result);
    return;
  }
  disconnectAccount(result.payload.accountId);
  res.json({ message: result.message, payload: null });
});
