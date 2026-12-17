import type { Request, Response } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";

import type { IAuthLocals } from "@/middlewares/requireAuth";

import {
  API_MAX_REQUESTS,
  API_WINDOW_MS,
  BODY_KEY_MAX_LENGTH,
  EMAIL_LINK_MAX_REQUESTS_PER_IP,
  EMAIL_SEND_MAX_REQUESTS,
  FORGOT_PASSWORD_MAX_REQUESTS_PER_IP,
  LOGIN_MAX_FAILURES,
  LOGIN_MAX_FAILURES_PER_IP,
  LOGIN_WINDOW_MS,
  PASSWORD_CHANGE_MAX_FAILURES,
  RATE_LIMIT_ERROR,
  WRONG_PASSWORD_STATUS,
} from "./rateLimit.constants";

function bodyText(req: Request, field: string): string {
  const body: unknown = req.body;
  if (typeof body !== "object" || body === null) return "";
  const value: unknown = Reflect.get(body, field);
  return typeof value === "string" ? value.slice(0, BODY_KEY_MAX_LENGTH).trim().toLowerCase() : "";
}

function loginKey(req: Request): string {
  return `${ipKeyGenerator(req.ip ?? "")}:${bodyText(req, "login")}`;
}

function isNotWrongPassword(_req: Request, res: Response): boolean {
  return res.statusCode !== WRONG_PASSWORD_STATUS;
}

function accountKey(req: Request, res: Response): string {
  return (
    (res as Response<unknown, IAuthLocals>).locals.auth?.accountId ?? ipKeyGenerator(req.ip ?? "")
  );
}

/**
 * Brute force guard: failed logins per IP + login inside the window (successful logins do not count).
 */
export const loginRateLimit = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  limit: LOGIN_MAX_FAILURES,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: loginKey,
  message: { error: RATE_LIMIT_ERROR },
});

/**
 * Password spraying guard: failed logins per IP across every login.
 */
export const loginIpRateLimit = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  limit: LOGIN_MAX_FAILURES_PER_IP,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: RATE_LIMIT_ERROR },
});

/**
 * Guess guard for the current password on password and email changes: wrong passwords per signed-in account
 * (runs after requireAuth).
 */
export const passwordChangeRateLimit = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  limit: PASSWORD_CHANGE_MAX_FAILURES,
  skipSuccessfulRequests: true,
  requestWasSuccessful: isNotWrongPassword,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: accountKey,
  message: { error: RATE_LIMIT_ERROR },
});

/**
 * Keeps the confirmation emails a signed-in account can ask for low (runs after requireAuth). Wrong passwords
 * send nothing and have their own limit, so they do not count here.
 */
export const confirmationEmailRateLimit = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  limit: EMAIL_SEND_MAX_REQUESTS,
  skipFailedRequests: true,
  requestWasSuccessful: isNotWrongPassword,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: accountKey,
  message: { error: RATE_LIMIT_ERROR },
});

/**
 * Keeps the reset links sent to one address low. It counts every request, whether the account exists or not,
 * so being limited reveals nothing.
 */
export const forgotPasswordRateLimit = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  limit: EMAIL_SEND_MAX_REQUESTS,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req: Request) => bodyText(req, "email"),
  message: { error: RATE_LIMIT_ERROR },
});

/**
 * Per-IP ceiling of reset requests across every email.
 */
export const forgotPasswordIpRateLimit = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  limit: FORGOT_PASSWORD_MAX_REQUESTS_PER_IP,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: RATE_LIMIT_ERROR },
});

/**
 * Per-IP ceiling of the routes that use an email link (the token itself is too long to guess).
 */
export const emailLinkIpRateLimit = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  limit: EMAIL_LINK_MAX_REQUESTS_PER_IP,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: RATE_LIMIT_ERROR },
});

/**
 * Coarse per-IP ceiling for the whole API.
 */
export const apiRateLimit = rateLimit({
  windowMs: API_WINDOW_MS,
  limit: API_MAX_REQUESTS,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: RATE_LIMIT_ERROR },
});
