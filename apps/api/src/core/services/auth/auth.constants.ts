import { ACCOUNT_PASSWORD_MIN_LENGTH, SESSION_COOKIE_NAME } from "@magista/shared";

export { SESSION_COOKIE_NAME };

export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

/** Remembers, for months, which browser already signed in to an account (it opens nothing by itself). */
export const DEVICE_COOKIE_NAME = "magista_device";

export const DEVICE_TTL_SECONDS = 60 * 60 * 24 * 180;

export const DEVICE_TOKEN_AUDIENCE = "device";

export const PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export const PASSWORD_LENGTH = 10;

export const JWT_ALGORITHM = "HS256";

export const DUMMY_PASSWORD_HASH =
  "$argon2id$v=19$m=65536,t=3,p=4$BA5jyEimzHCN87P6DyZmjA$6ssUtb4/mAwpTuSAO4kHkvUVhJGaE+3PFnPMAqqvye0";

export const PASSWORD_MIN_LENGTH = ACCOUNT_PASSWORD_MIN_LENGTH;

export const ACCOUNT_TOKEN_BYTES = 32;
