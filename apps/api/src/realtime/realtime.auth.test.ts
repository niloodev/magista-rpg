import { beforeEach, describe, expect, it, vi } from "vitest";

import { authenticate, authErrors } from "@/core/controllers/auth";
import { verifySessionToken } from "@/core/services/auth";

import { authenticateSocket } from "./realtime.auth";
import type { RealtimeSocket } from "./realtime.types";

vi.mock("@/core/controllers/auth", async () => ({
  ...(await vi.importActual<object>("@/core/controllers/auth/auth.errors")),
  authenticate: vi.fn(),
}));
vi.mock("@/core/services/auth", () => ({
  SESSION_COOKIE_NAME: "session",
  verifySessionToken: vi.fn(),
}));

const account = { id: "a1", login: "ana", role: "PLAYER" as const };

async function connect(cookie?: string) {
  const socket = { handshake: { headers: { cookie } }, data: {} };
  const next = vi.fn<(error?: Error) => void>();
  await authenticateSocket(socket as unknown as RealtimeSocket, next);
  return { socket, refusal: next.mock.calls[0]?.[0]?.message };
}

describe("authenticateSocket", () => {
  beforeEach(() => {
    vi.mocked(verifySessionToken).mockReturnValue({ sub: "a1", ver: 1 });
    vi.mocked(authenticate).mockResolvedValue({
      message: "ok",
      payload: { accountId: "a1", role: "PLAYER", session: { account } },
    });
  });

  it("lets a valid session in", async () => {
    const { socket, refusal } = await connect("session=token");
    expect(refusal).toBeUndefined();
    expect(socket.data).toEqual({ member: { accountId: "a1", login: "ana", role: "PLAYER" } });
  });

  it("refuses as unauthorized without a session", async () => {
    vi.mocked(verifySessionToken).mockReturnValue(null);
    expect((await connect("session=token")).refusal).toBe("unauthorized");
    expect((await connect()).refusal).toBe("unauthorized");
  });

  it("tells a revoked session apart from one that could not be checked", async () => {
    vi.mocked(authenticate).mockResolvedValueOnce({ error: authErrors.sessionNotFound });
    expect((await connect("session=token")).refusal).toBe("unauthorized");
    vi.mocked(authenticate).mockResolvedValueOnce({ error: authErrors.unexpected });
    expect((await connect("session=token")).refusal).toBe("unavailable");
  });
});
