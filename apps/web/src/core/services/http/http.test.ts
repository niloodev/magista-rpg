import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiRequest, toMediaUrl } from "./http";
import { API_URL, KEEPALIVE_MAX_BYTES, NETWORK_ERROR } from "./http.constants";

const fetchMock = vi.fn<typeof fetch>();

const answer = () => new Response(JSON.stringify({ message: "ok", payload: 1 }));

const keptAt = (call: number) => fetchMock.mock.calls[call]?.[1]?.keepalive ?? false;

describe("apiRequest", () => {
  beforeEach(() => {
    fetchMock.mockReset().mockImplementation(async () => answer());
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("returns the envelope and turns a network failure into an error", async () => {
    await expect(apiRequest("/x")).resolves.toEqual({ message: "ok", payload: 1 });
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    await expect(apiRequest("/x")).resolves.toEqual({ error: NETWORK_ERROR, status: null });
  });

  it("tells the HTTP status of a refusal apart from an unreadable answer", async () => {
    fetchMock.mockResolvedValueOnce(new Response('{"error":"Sessão expirada"}', { status: 401 }));
    await expect(apiRequest("/x")).resolves.toEqual({ error: "Sessão expirada", status: 401 });
    fetchMock.mockResolvedValueOnce(new Response("<h1>Bad gateway</h1>", { status: 502 }));
    await expect(apiRequest("/x")).resolves.toEqual({ error: NETWORK_ERROR, status: null });
  });

  it("only asks for keepalive when requested and when the body fits the browser limit", async () => {
    await apiRequest("/x", { method: "PUT", body: "a" });
    await apiRequest("/x", { method: "PUT", body: "a", keepalive: true });
    await apiRequest("/x", {
      method: "PUT",
      body: "é".repeat(KEEPALIVE_MAX_BYTES / 2),
      keepalive: true,
    });
    expect([keptAt(0), keptAt(1), keptAt(2)]).toEqual([false, true, false]);
  });

  it("counts the bodies in flight together and frees the room when they end", async () => {
    const body = "a".repeat(KEEPALIVE_MAX_BYTES / 2 + 1);
    let finish: (response: Response) => void = () => undefined;
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const first = apiRequest("/x", { method: "PUT", body, keepalive: true });
    await apiRequest("/x", { method: "PUT", body, keepalive: true });
    finish(answer());
    await first;
    await apiRequest("/x", { method: "PUT", body, keepalive: true });
    expect([keptAt(0), keptAt(1), keptAt(2)]).toEqual([true, false, true]);
  });
});

describe("media URLs", () => {
  it("keeps library files cached across versions and tags the older ones", () => {
    expect(toMediaUrl("/media/media/id/full.webp")).toBe(`${API_URL}/media/media/id/full.webp`);
    expect(toMediaUrl("/media/old/a.webp")).toMatch(/\/media\/old\/a\.webp\?v=/);
    expect(toMediaUrl(null)).toBeNull();
  });
});
