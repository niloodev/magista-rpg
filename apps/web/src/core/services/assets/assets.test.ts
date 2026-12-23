import { afterEach, describe, expect, it, vi } from "vitest";

import { warmAsset } from "./assets";

afterEach(() => vi.unstubAllGlobals());

/** A server that only answers when told to, and gives up when the request is cancelled. */
function heldFetch() {
  const answers: (() => void)[] = [];
  const fetch = vi.fn(
    (_url: string, { signal }: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        signal?.addEventListener("abort", () => reject(new Error("aborted")));
        answers.push(() => resolve(new Response("map")));
      }),
  );
  vi.stubGlobal("fetch", fetch);
  return { fetch, answers };
}

describe("warmAsset", () => {
  it("downloads a file once per tab", async () => {
    const { fetch, answers } = heldFetch();
    const first = warmAsset("http://media/once", () => undefined);
    const second = warmAsset("http://media/once", () => undefined);
    answers[0]?.();
    await Promise.all([first, second]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("tells the size of a file that was already here, so it counts in the budget", async () => {
    const { answers } = heldFetch();
    const first = warmAsset("http://media/size", () => undefined);
    answers[0]?.();
    await first;
    const onBytes = vi.fn();
    await warmAsset("http://media/size", onBytes);
    expect(onBytes).toHaveBeenLastCalledWith({ loaded: 3, total: 3 });
  });

  it("starts again after being cancelled, and the cancelled one does not forget the new download", async () => {
    const { fetch, answers } = heldFetch();
    const leaving = new AbortController();
    const cancelled = warmAsset("http://media/again", () => undefined, leaving.signal);
    leaving.abort();
    const reopened = warmAsset("http://media/again", () => undefined);
    await expect(cancelled).rejects.toThrow();
    const shared = warmAsset("http://media/again", () => undefined);
    answers[1]?.();
    await Promise.all([reopened, shared]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
