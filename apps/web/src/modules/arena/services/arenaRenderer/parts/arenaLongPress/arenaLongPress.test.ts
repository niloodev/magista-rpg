import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ARENA_LONG_PRESS_MS, ARENA_LONG_PRESS_SLOP } from "../../arenaRenderer.constants";
import { ArenaLongPress } from "./arenaLongPress";

describe("ArenaLongPress", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("reports what was pressed when the finger rests, even trembling a little", () => {
    const onPress = vi.fn();
    const press = new ArenaLongPress<string>(onPress);
    press.start(1, { x: 10, y: 10 }, "orc");
    expect(press.holds(1, { x: 10 + ARENA_LONG_PRESS_SLOP / 2, y: 10 })).toBe(true);
    vi.advanceTimersByTime(ARENA_LONG_PRESS_MS);
    expect(onPress).toHaveBeenCalledExactlyOnceWith("orc");
    expect(press.holds(1, { x: 10, y: 10 })).toBe(false);
  });

  it("gives up when the finger moves away, so it drags the token instead", () => {
    const onPress = vi.fn();
    const press = new ArenaLongPress<string>(onPress);
    press.start(1, { x: 10, y: 10 }, "orc");
    expect(press.holds(1, { x: 10 + ARENA_LONG_PRESS_SLOP * 2, y: 10 })).toBe(false);
    vi.advanceTimersByTime(ARENA_LONG_PRESS_MS);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("ignores the moves of another finger and gives up when stopped", () => {
    const onPress = vi.fn();
    const press = new ArenaLongPress<string>(onPress);
    press.start(1, { x: 10, y: 10 }, "orc");
    expect(press.holds(2, { x: 200, y: 200 })).toBe(false);
    expect(press.holds(1, { x: 10, y: 10 })).toBe(true);
    press.stop();
    vi.advanceTimersByTime(ARENA_LONG_PRESS_MS);
    expect(onPress).not.toHaveBeenCalled();
  });
});
