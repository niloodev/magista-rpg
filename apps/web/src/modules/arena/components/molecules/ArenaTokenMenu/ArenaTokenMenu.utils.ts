import type { IArenaPoint } from "@magista/shared";

import { SHORTCUT_NAMES, TOKEN_MENU_GUTTER_PX } from "./ArenaTokenMenu.constants";
import type { IArenaTokenMenuItem } from "./ArenaTokenMenu.types";

/**
 * Top-left corner of a menu opened at `anchor`: to the right and below it, flipped to the other side when it
 * would leave the window, never past the gutter.
 */
export function menuPosition(
  anchor: IArenaPoint,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): IArenaPoint {
  const fitsRight = anchor.x + size.width + TOKEN_MENU_GUTTER_PX <= viewport.width;
  const fitsBelow = anchor.y + size.height + TOKEN_MENU_GUTTER_PX <= viewport.height;
  const x = fitsRight ? anchor.x : anchor.x - size.width;
  const y = fitsBelow ? anchor.y : anchor.y - size.height;
  const maxX = viewport.width - size.width - TOKEN_MENU_GUTTER_PX;
  const maxY = viewport.height - size.height - TOKEN_MENU_GUTTER_PX;
  return {
    x: Math.max(TOKEN_MENU_GUTTER_PX, Math.min(x, maxX)),
    y: Math.max(TOKEN_MENU_GUTTER_PX, Math.min(y, maxY)),
  };
}

/** Items under the title of their group, in the order the groups first appear. */
export function menuGroups(
  items: IArenaTokenMenuItem[],
): { title: string; items: IArenaTokenMenuItem[] }[] {
  const groups = new Map<string, IArenaTokenMenuItem[]>();
  for (const item of items) groups.set(item.group, [...(groups.get(item.group) ?? []), item]);
  return [...groups].map(([title, entries]) => ({ title, items: entries }));
}

/** What the eye reads for an `aria-keyshortcuts` value: "Control+C" is "Ctrl+C". */
export function shortcutLabel(shortcut: string): string {
  return shortcut
    .split("+")
    .map((key) => SHORTCUT_NAMES[key] ?? key)
    .join("+");
}
