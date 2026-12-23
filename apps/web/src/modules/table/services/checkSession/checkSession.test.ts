import { describe, expect, it, vi } from "vitest";

import { apiRequest } from "@/core/services/http";
import { SESSION_CHECK_TIMEOUT_MS } from "@/modules/table/table.constants";

import { checkSession } from "./checkSession";

vi.mock("@/core/services/http", () => ({ apiRequest: vi.fn(), UNAUTHORIZED_STATUS: 401 }));

describe("checkSession", () => {
  it("returns whose session is active", async () => {
    const session = { account: { id: "a1", login: "ana", role: "PLAYER" as const } };
    vi.mocked(apiRequest).mockResolvedValueOnce({ message: "ok", payload: session });
    await expect(checkSession()).resolves.toEqual({ status: "active", session });
  });

  it("does not wait forever for an answer", async () => {
    vi.useFakeTimers();
    vi.mocked(apiRequest).mockReturnValueOnce(new Promise(() => undefined));
    const check = checkSession();
    await vi.advanceTimersByTimeAsync(SESSION_CHECK_TIMEOUT_MS);
    await expect(check).resolves.toEqual({ status: "unknown" });
    vi.useRealTimers();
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
