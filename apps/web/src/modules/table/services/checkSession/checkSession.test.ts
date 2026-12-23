import { describe, expect, it, vi } from "vitest";

import { apiRequest } from "@/core/services/http";

import { checkSession } from "./checkSession";

vi.mock("@/core/services/http", () => ({ apiRequest: vi.fn(), UNAUTHORIZED_STATUS: 401 }));

describe("checkSession", () => {
  it("returns whose session is active", async () => {
    const session = { account: { id: "a1", login: "ana", role: "PLAYER" as const } };
    vi.mocked(apiRequest).mockResolvedValueOnce({ message: "ok", payload: session });
    await expect(checkSession()).resolves.toEqual({ status: "active", session });
  });

  it.each([
    [401, "expired"],
    [429, "unknown"],
    [503, "unknown"],
    [null, "unknown"],
  ])("reads the failure %s as %s", async (status, expected) => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ error: "falhou", status });
    await expect(checkSession()).resolves.toEqual({ status: expected });
  });
});
