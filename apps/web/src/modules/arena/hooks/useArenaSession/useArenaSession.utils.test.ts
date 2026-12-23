import type { IArenaToken } from "@magista/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ARENA_NUDGE_COMMIT_MS, ARENA_SIZE_COMMIT_MS } from "@/modules/arena/arena.constants";

import { createArenaEdits } from "./useArenaSession.utils";

const token = (id: string, patch: Partial<IArenaToken> = {}) =>
  ({ id, x: 0, y: 0, size: 100, name: "Orc", ...patch }) as IArenaToken;

describe("createArenaEdits", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("gathers quick arrow steps into one move with the last spot", () => {
    const edits = createArenaEdits();
    const commit = vi.fn();
    edits.nudge([{ tokenId: "a", x: 10, y: 0 }], commit);
    vi.advanceTimersByTime(ARENA_NUDGE_COMMIT_MS - 1);
    edits.nudge([{ tokenId: "a", x: 20, y: 0 }], commit);
    vi.advanceTimersByTime(ARENA_NUDGE_COMMIT_MS);
    expect(commit).toHaveBeenCalledExactlyOnceWith([{ tokenId: "a", x: 20, y: 0 }]);
  });

  it("keeps the spot being moved and takes the rest of what the server sent", () => {
    const edits = createArenaEdits();
    edits.nudge([{ tokenId: "a", x: 20, y: 0 }], vi.fn());
    const [merged] = edits.merge([token("a", { x: 5, name: "Troll" })], [token("a", { x: 20 })]);
    expect(merged).toMatchObject({ x: 20, name: "Troll" });
    edits.settleNudges(["a"]);
    const [free] = edits.merge([token("a", { x: 5 })], [token("a", { x: 20 })]);
    expect(free?.x).toBe(5);
  });

  it("does not send steps already sent by a drag", () => {
    const edits = createArenaEdits();
    const commit = vi.fn();
    edits.nudge([{ tokenId: "a", x: 20, y: 0 }], commit);
    edits.settleNudges(["a"]);
    vi.advanceTimersByTime(ARENA_NUDGE_COMMIT_MS);
    expect(commit).not.toHaveBeenCalled();
  });

  it("gathers sizes, the newest of each token, and protects them meanwhile", () => {
    const edits = createArenaEdits();
    const commit = vi.fn();
    edits.resize([{ id: "a", size: 120 }], commit);
    edits.resize(
      [
        { id: "a", size: 140 },
        { id: "b", size: 90 },
      ],
      commit,
    );
    const [merged] = edits.merge([token("a")], [token("a", { size: 140 })]);
    expect(merged?.size).toBe(140);
    vi.advanceTimersByTime(ARENA_SIZE_COMMIT_MS);
    expect(commit).toHaveBeenCalledExactlyOnceWith([
      { id: "a", size: 140 },
      { id: "b", size: 90 },
    ]);
  });

  it("hands over what was waiting when the page closes, and sends nothing after", () => {
    const edits = createArenaEdits();
    const commit = vi.fn();
    edits.nudge([{ tokenId: "a", x: 20, y: 0 }], commit);
    edits.resize([{ id: "b", size: 90 }], commit);
    expect(edits.leave()).toEqual({
      moves: [{ tokenId: "a", x: 20, y: 0 }],
      sizes: [{ id: "b", size: 90 }],
    });
    vi.advanceTimersByTime(ARENA_NUDGE_COMMIT_MS + ARENA_SIZE_COMMIT_MS);
    expect(commit).not.toHaveBeenCalled();
    expect(edits.leave()).toEqual({ moves: [], sizes: null });
  });
});
