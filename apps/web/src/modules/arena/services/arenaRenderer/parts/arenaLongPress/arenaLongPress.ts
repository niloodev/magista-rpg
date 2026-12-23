import type { IArenaPoint } from "@magista/shared";

import { ARENA_LONG_PRESS_MS, ARENA_LONG_PRESS_SLOP } from "../../arenaRenderer.constants";
import { distance } from "../../arenaRenderer.utils";

/**
 * A finger resting in one place: after `ARENA_LONG_PRESS_MS` it reports what was pressed; moving away from where it
 * landed or lifting it gives up.
 */
export class ArenaLongPress<T> {
  private press: { pointerId: number; start: IArenaPoint; timer: number } | null = null;

  constructor(private readonly onPress: (pressed: T) => void) {}

  start(pointerId: number, { x, y }: IArenaPoint, pressed: T): void {
    this.stop();
    this.press = {
      pointerId,
      start: { x, y },
      timer: window.setTimeout(() => {
        this.press = null;
        this.onPress(pressed);
      }, ARENA_LONG_PRESS_MS),
    };
  }

  /** Whether that finger still rests where it landed, so its small moves do not drag anything. */
  holds(pointerId: number, point: IArenaPoint): boolean {
    if (this.press?.pointerId !== pointerId) return false;
    if (distance(point, this.press.start) < ARENA_LONG_PRESS_SLOP) return true;
    this.stop();
    return false;
  }

  stop(): void {
    if (this.press) window.clearTimeout(this.press.timer);
    this.press = null;
  }
}
