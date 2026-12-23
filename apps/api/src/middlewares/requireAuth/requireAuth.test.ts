import type { Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authErrors, authenticate } from "@/core/controllers/auth";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/core/services/auth";

import { requireAuth } from "./requireAuth";
import type { IAuthLocals } from "./requireAuth.types";

vi.mock("@/core/controllers/auth", async () => ({
  ...(await vi.importActual<object>("@/core/controllers/auth/auth.errors")),
  authenticate: vi.fn(),
}));
vi.mock("@/core/services/auth", () => ({
  SESSION_COOKIE_NAME: "session",
  verifySessionToken: vi.fn(),
}));

const viewer: IAuthLocals["auth"] = {
  accountId: "a1",
  role: "PLAYER",
  session: { account: { id: "a1", login: "ana", role: "PLAYER" } },
};

async function run(cookies: Record<string, string> = { [SESSION_COOKIE_NAME]: "token" }) {
  const res = {
    locals: {},
    clearCookie: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  const next = vi.fn();
  await requireAuth(
    { cookies } as unknown as Request,
    res as unknown as Response<unknown, IAuthLocals>,
    next,
  );
  return { res, next };
}

describe("requireAuth", () => {
  beforeEach(() => {
    vi.mocked(verifySessionToken).mockReturnValue({ sub: "a1", ver: 1 });
    vi.mocked(authenticate).mockResolvedValue({ message: "ok", payload: viewer });
  });

  it("exposes the viewer of a valid session", async () => {
    const { res, next } = await run();
    expect(next).toHaveBeenCalledOnce();
    expect(res.locals).toEqual({ auth: viewer });
  });

  it.each([
    ["without a cookie", () => run({})],
    [
      "with an invalid token",
      () => {
        vi.mocked(verifySessionToken).mockReturnValue(null);
        return run();
      },
    ],
    [
      "with a revoked session",
      () => {
        vi.mocked(authenticate).mockResolvedValue({ error: authErrors.sessionNotFound });
        return run();
      },
    ],
  ])("answers 401 and clears the cookie %s", async (_name, act) => {
    const { res, next } = await act();
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.clearCookie).toHaveBeenCalledOnce();
  });

  it("answers 503 and keeps the cookie when the session could not be checked", async () => {
    vi.mocked(authenticate).mockResolvedValue({ error: authErrors.unexpected });
    const { res, next } = await run();
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.clearCookie).not.toHaveBeenCalled();
  });
});
