import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiRequest } from "@/core/services/http";

import { logout } from "./logout";
import { LOGOUT_FAILED_ERROR } from "./logout.constants";

vi.mock("@/core/services/http", () => ({ apiRequest: vi.fn(), UNAUTHORIZED_STATUS: 401 }));

const setSession = vi.fn();

describe("logout", () => {
  beforeEach(() => vi.clearAllMocks());

  it("clears the session when the API ended it or it was already gone", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ message: "ok", payload: null });
    await expect(logout({ setSession })).resolves.toEqual({ ok: true });
    vi.mocked(apiRequest).mockResolvedValueOnce({ error: "expirada", status: 401 });
    await expect(logout({ setSession })).resolves.toEqual({ ok: true });
    expect(setSession.mock.calls).toEqual([[null], [null]]);
  });

  it("keeps the session and tells when the API could not end it", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ error: "rede", status: null });
    await expect(logout({ setSession })).resolves.toEqual({
      ok: false,
      error: LOGOUT_FAILED_ERROR,
    });
    expect(setSession).not.toHaveBeenCalled();
  });
});
