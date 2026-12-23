import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiRequest } from "@/core/services/http";

import { fetchSession } from "./fetchSession";

vi.mock("@/core/services/http", () => ({ apiRequest: vi.fn(), UNAUTHORIZED_STATUS: 401 }));

const session = { account: { id: "a1", login: "ana", role: "PLAYER" as const } };
const deps = { setSession: vi.fn(), setSessionStatus: vi.fn() };

describe("fetchSession", () => {
  beforeEach(() => vi.clearAllMocks());

  it("stores the session, or null when there is none", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ message: "ok", payload: session });
    await fetchSession(deps);
    expect(deps.setSession).toHaveBeenLastCalledWith(session);
    vi.mocked(apiRequest).mockResolvedValueOnce({ error: "expirada", status: 401 });
    await fetchSession(deps);
    expect(deps.setSession).toHaveBeenLastCalledWith(null);
  });

  it.each([null, 429, 500, 503])("keeps the person logged in on a failure %s", async (status) => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ error: "falhou", status });
    await fetchSession(deps);
    expect(deps.setSession).not.toHaveBeenCalled();
    expect(deps.setSessionStatus).toHaveBeenLastCalledWith("error");
  });
});
