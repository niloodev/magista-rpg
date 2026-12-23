import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";

import { sameOrigin } from "./sameOrigin";

const WEB = "https://mesa.exemplo";

function send(method: string, origin?: string) {
  const next = vi.fn();
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  sameOrigin(WEB)(
    { method, headers: { origin } } as unknown as Request,
    { status } as unknown as Response,
    next,
  );
  return { passed: next.mock.calls.length === 1, status };
}

describe("sameOrigin", () => {
  it("refuses changes coming from another site, even from a neighbor subdomain", () => {
    for (const origin of ["https://outra.exemplo", "https://sub.mesa.exemplo", "null"]) {
      const { passed, status } = send("POST", origin);
      expect(passed).toBe(false);
      expect(status).toHaveBeenCalledWith(403);
    }
  });

  it("lets the app, reads and requests without an origin through", () => {
    expect(send("POST", WEB).passed).toBe(true);
    expect(send("DELETE").passed).toBe(true);
    expect(send("GET", "https://outra.exemplo").passed).toBe(true);
  });
});
