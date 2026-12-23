import { createHash, randomBytes, randomInt } from "node:crypto";

import argon2 from "argon2";
import jwt from "jsonwebtoken";

import { getEnv } from "@/core/services/env";

import {
  ACCOUNT_TOKEN_BYTES,
  DEVICE_TOKEN_AUDIENCE,
  DEVICE_TTL_SECONDS,
  DUMMY_PASSWORD_HASH,
  JWT_ALGORITHM,
  PASSWORD_ALPHABET,
  PASSWORD_LENGTH,
  SESSION_TTL_SECONDS,
} from "./auth.constants";
import type { IKnownDevice, ISessionTokenPayload } from "./auth.types";

/**
 * Hashes a plain password with argon2id.
 */
export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

/**
 * Checks a plain password against an argon2 hash.
 */
export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

/**
 * Signs a session token for the given account.
 */
export function signSessionToken(payload: ISessionTokenPayload): string {
  return jwt.sign(payload, getEnv().JWT_SECRET, {
    algorithm: JWT_ALGORITHM,
    expiresIn: SESSION_TTL_SECONDS,
  });
}

/**
 * Verifies a session token and returns its payload, or null when invalid or expired.
 */
export function verifySessionToken(token: string): ISessionTokenPayload | null {
  try {
    const decoded = jwt.verify(token, getEnv().JWT_SECRET, { algorithms: [JWT_ALGORITHM] });
    if (typeof decoded === "string" || typeof decoded.sub !== "string") return null;
    if (decoded.aud !== undefined) return null;
    return { sub: decoded.sub, ver: typeof decoded.ver === "number" ? decoded.ver : -1 };
  } catch {
    return null;
  }
}

/**
 * Signs the token that marks a browser as already used by a login. It is not a session: it only keeps strangers from
 * using up the sign-in attempts of whoever plays on that browser.
 */
export function signDeviceToken({ id, login }: IKnownDevice): string {
  return jwt.sign({ sub: login, jti: id }, getEnv().JWT_SECRET, {
    algorithm: JWT_ALGORITHM,
    audience: DEVICE_TOKEN_AUDIENCE,
    expiresIn: DEVICE_TTL_SECONDS,
  });
}

/**
 * Reads a device token, or null when invalid, expired or of another kind.
 */
export function verifyDeviceToken(token: string): IKnownDevice | null {
  try {
    const decoded = jwt.verify(token, getEnv().JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
      audience: DEVICE_TOKEN_AUDIENCE,
    });
    if (typeof decoded === "string" || !decoded.sub || !decoded.jti) return null;
    return { id: decoded.jti, login: decoded.sub };
  } catch {
    return null;
  }
}

/**
 * Generates a readable random password (no ambiguous characters).
 */
export function generatePassword(): string {
  return Array.from(
    { length: PASSWORD_LENGTH },
    () => PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)],
  ).join("");
}

/**
 * Spends the same argon2 time as a real check when the login does not exist, so response time does not reveal accounts.
 */
export async function verifyAgainstDummy(password: string): Promise<false> {
  await verifyPassword(DUMMY_PASSWORD_HASH, password);
  return false;
}

/**
 * Creates the random one-time token that goes in an email link.
 */
export function generateAccountToken(): string {
  return randomBytes(ACCOUNT_TOKEN_BYTES).toString("base64url");
}

/**
 * Digest of a one-time token, the only form kept in the database (the token is random, so a fast hash is enough).
 */
export function hashAccountToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
