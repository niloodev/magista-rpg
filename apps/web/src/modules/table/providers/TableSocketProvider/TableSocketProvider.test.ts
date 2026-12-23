import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SessionCheck } from "@/modules/table/services";
import {
  SESSION_RECHECK_DELAY_MS,
  SESSION_RECHECK_MAX_DELAY_MS,
} from "@/modules/table/table.constants";

import { createSessionResumer } from "./TableSocketProvider.utils";

function build(...answers: SessionCheck["status"][]) {
  const deps = {
    check: vi.fn(async () => answers.shift() ?? "active"),
    connect: vi.fn(),
    expire: vi.fn(),
  };
  return { deps, resumer: createSessionResumer(deps) };
}

describe("createSessionResumer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0.5);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("reconnects at once when the server dropped a connection whose session is valid", async () => {
    const { deps, resumer } = build("active");
    resumer.dropped();
    await vi.advanceTimersByTimeAsync(0);
    expect(deps.connect).toHaveBeenCalledOnce();
  });

  it("ends the session only after a second expired answer", async () => {
    const { deps, resumer } = build("expired", "expired");
    resumer.dropped();
    await vi.advanceTimersByTimeAsync(0);
    expect(deps.expire).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(SESSION_RECHECK_DELAY_MS);
    expect(deps.expire).toHaveBeenCalledOnce();
    expect(deps.connect).not.toHaveBeenCalled();
  });

  it("keeps trying while the API cannot tell, and never ends the session for that", async () => {
    const { deps, resumer } = build("unknown", "expired", "unknown", "active");
    resumer.refused();
    await vi.advanceTimersByTimeAsync(SESSION_RECHECK_DELAY_MS * 15);
    expect(deps.check).toHaveBeenCalledTimes(4);
    expect(deps.expire).not.toHaveBeenCalled();
    expect(deps.connect).toHaveBeenCalledOnce();
  });

  it("waits longer after each refusal, up to a limit, and starts over once connected", async () => {
    const { deps, resumer } = build();
    for (let refusal = 0; refusal < 10; refusal += 1) {
      resumer.refused();
      await vi.advanceTimersByTimeAsync(SESSION_RECHECK_MAX_DELAY_MS);
    }
    expect(deps.connect).toHaveBeenCalledTimes(10);
    resumer.refused();
    await vi.advanceTimersByTimeAsync(SESSION_RECHECK_MAX_DELAY_MS - 1);
    expect(deps.connect).toHaveBeenCalledTimes(10);
    resumer.connected();
    resumer.refused();
    await vi.advanceTimersByTimeAsync(SESSION_RECHECK_DELAY_MS);
    expect(deps.connect).toHaveBeenCalledTimes(11);
  });

  it("spreads the attempts so every device does not come back at the same instant", async () => {
    const { deps, resumer } = build();
    vi.mocked(Math.random).mockReturnValue(0);
    resumer.refused();
    await vi.advanceTimersByTimeAsync(SESSION_RECHECK_DELAY_MS * 0.75);
    expect(deps.connect).toHaveBeenCalledOnce();
  });

  it("does nothing after being disposed, even with a check in flight", async () => {
    const { deps, resumer } = build("active");
    resumer.dropped();
    resumer.refused();
    resumer.dispose();
    await vi.advanceTimersByTimeAsync(SESSION_RECHECK_MAX_DELAY_MS);
    expect(deps.connect).not.toHaveBeenCalled();
    expect(deps.check).toHaveBeenCalledOnce();
  });
});
