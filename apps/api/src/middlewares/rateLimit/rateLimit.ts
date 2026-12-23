import type { Request, Response } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";

import { toLoginKey } from "@/core/models/account";
import {
  DEVICE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  verifyDeviceToken,
  verifySessionToken,
  type IKnownDevice,
} from "@/core/services/auth";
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
  MEDIA_MAX_REQUESTS,
  PASSWORD_CHANGE_MAX_FAILURES,
  RATE_LIMIT_ERROR,
  WRONG_PASSWORD_STATUS,
} from "./rateLimit.constants";

function bodyText(req: Request, field: string): string {
  const body: unknown = req.body;
  if (typeof body !== "object" || body === null) return "";
  const value: unknown = Reflect.get(body, field);
  return typeof value === "string" ? value.trim().toLowerCase().slice(0, BODY_KEY_MAX_LENGTH) : "";
}

function cookieText(req: Request, name: string): string | null {
  const value: unknown = (req.cookies as Record<string, unknown> | undefined)?.[name];
  return typeof value === "string" ? value : null;
}

function knownDevice(req: Request): IKnownDevice | null {
  const token = cookieText(req, DEVICE_COOKIE_NAME);
  return token ? verifyDeviceToken(token) : null;
}

function loginDevice(req: Request): IKnownDevice | null {
  const device = knownDevice(req);
  return device && device.login === toLoginKey(bodyText(req, "login")) ? device : null;
}

function loginKey(req: Request): string {
  const device = loginDevice(req);
  return device
    ? `device:${device.id}`
    : `${ipKeyGenerator(req.ip ?? "")}:${bodyText(req, "login")}`;
}

function requesterKey(req: Request): string {
  const token = cookieText(req, SESSION_COOKIE_NAME);
  const session = token ? verifySessionToken(token) : null;
  if (session) return `account:${session.sub}`;
  const device = knownDevice(req);
  return device ? `device:${device.id}` : ipKeyGenerator(req.ip ?? "");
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
 * Brute force guard: failed logins per IP + login inside the window (successful logins do not count). A browser that
 * already signed in with that login has its own count, so strangers sharing the IP cannot lock its player out.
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
 * Password spraying guard: failed logins per IP across every login (not counted for a browser known by that login).
 */
export const loginIpRateLimit = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  limit: LOGIN_MAX_FAILURES_PER_IP,
  skipSuccessfulRequests: true,
  skip: (req: Request) => loginDevice(req) !== null,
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
 * Ceiling of image requests, apart from the API one so that loading a scene never blocks saving a sheet.
 */
export const mediaRateLimit = rateLimit({
  windowMs: API_WINDOW_MS,
  limit: MEDIA_MAX_REQUESTS,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: requesterKey,
  message: { error: RATE_LIMIT_ERROR },
});

/**
 * Coarse ceiling for the whole API, per account (behind the production tunnel every player shares one IP).
 */
export const apiRateLimit = rateLimit({
  windowMs: API_WINDOW_MS,
  limit: API_MAX_REQUESTS,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: requesterKey,
  message: { error: RATE_LIMIT_ERROR },
});
