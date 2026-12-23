import type { Request, Response } from "express";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { DEVICE_COOKIE_NAME, signDeviceToken, verifyDeviceToken } from "@/core/services/auth";

import { rememberDevice } from "./auth.routes.utils";

beforeAll(() => {
  process.env.DATABASE_URL = "postgresql://test";
  process.env.JWT_SECRET = "x".repeat(40);
});

function remember(current: string | undefined, login: string) {
  const cookie = vi.fn();
  const req = { cookies: { [DEVICE_COOKIE_NAME]: current } } as unknown as Request;
  rememberDevice(req, { cookie } as unknown as Response, login);
  return cookie;
}

describe("rememberDevice", () => {
  it("marks a new browser with an httpOnly token of that login", () => {
    const cookie = remember(undefined, " Lyra ");
    const [name, token, options] = cookie.mock.calls[0] as [string, string, object];
    expect(name).toBe(DEVICE_COOKIE_NAME);
    expect(verifyDeviceToken(token)?.login).toBe("lyra");
    expect(options).toMatchObject({ httpOnly: true, sameSite: "lax" });
  });

  it("keeps the device, and so its count of attempts, when the same login signs in again", () => {
    expect(remember(signDeviceToken({ id: "d1", login: "lyra" }), "Lyra")).not.toHaveBeenCalled();
  });

  it("replaces the token of another login and a forged one", () => {
    expect(remember(signDeviceToken({ id: "d1", login: "talis" }), "lyra")).toHaveBeenCalledOnce();
    expect(remember("forjado", "lyra")).toHaveBeenCalledOnce();
  });
});
