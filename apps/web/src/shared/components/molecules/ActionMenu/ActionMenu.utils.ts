import {
  CLIPPING_OVERFLOWS,
  MENU_GAP_PX,
  MENU_MIN_WIDTH_PX,
  VIEWPORT_GUTTER_PX,
} from "./ActionMenu.constants";

/**
 * Whether the menu should line up with the button's left edge: when opening leftwards would leave the screen.
 */
export function alignsStart(button: { right: number } | undefined): boolean {
  return button ? button.right < MENU_MIN_WIDTH_PX + VIEWPORT_GUTTER_PX : false;
}

/**
 * Whether the menu should open above its button: when it does not fit below (inside the nearest clipping or
 * scrolling box and the viewport) and there is more room above. Opening down there would grow the scroll area.
 */
export function shouldOpenUp(
  button: { top: number; bottom: number },
  menuHeight: number,
  bounds: { top: number; bottom: number },
): boolean {
  const below = bounds.bottom - button.bottom - MENU_GAP_PX;
  const above = button.top - bounds.top - MENU_GAP_PX;
  return below < menuHeight && above > below;
}

/**
 * Visible vertical bounds for a menu inside `element`: the viewport cut by every clipping or scrolling ancestor.
 */
export function visibleBounds(element: HTMLElement): { top: number; bottom: number } {
  let top = 0;
  let bottom = window.innerHeight;
  for (let node = element.parentElement; node; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if (!CLIPPING_OVERFLOWS.includes(overflow as (typeof CLIPPING_OVERFLOWS)[number])) continue;
    const rect = node.getBoundingClientRect();
    top = Math.max(top, rect.top);
    bottom = Math.min(bottom, rect.bottom);
  }
  return { top, bottom };
}
