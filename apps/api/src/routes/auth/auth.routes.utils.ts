import { randomUUID } from "node:crypto";

import type { CookieOptions, Request, Response } from "express";

import {
  DEVICE_COOKIE_NAME,
  DEVICE_TTL_SECONDS,
  SESSION_TTL_SECONDS,
  signDeviceToken,
  toLoginKey,
  verifyDeviceToken,
} from "@/core/services/auth";
import { getEnv } from "@/core/services/env";

/**
 * Options of the session cookie.
 */
export function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: getEnv().COOKIE_SECURE,
    path: "/",
    maxAge: SESSION_TTL_SECONDS * 1000,
  };
}

/**
 * Marks this browser as used by the account, so strangers sharing the IP cannot lock its player out of the login.
 * Only a successful sign-in may call it: each new device has its own count of password attempts.
 */
export function rememberDevice(req: Request, res: Response, accountLogin: string): void {
  const current: unknown = req.cookies?.[DEVICE_COOKIE_NAME];
  const login = toLoginKey(accountLogin);
  if (typeof current === "string" && verifyDeviceToken(current)?.login === login) return;
  res.cookie(DEVICE_COOKIE_NAME, signDeviceToken({ id: randomUUID(), login }), {
    ...sessionCookieOptions(),
    maxAge: DEVICE_TTL_SECONDS * 1000,
  });
}
