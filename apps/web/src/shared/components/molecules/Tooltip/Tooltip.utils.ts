import { TOOLTIP_GAP_PX, TOOLTIP_GUTTER_PX } from "./Tooltip.constants";
import type { ITooltipAnchor } from "./Tooltip.types";

/**
 * Top-left corner of a tooltip centered below its target, kept inside the viewport (flips above when there is
 * no room below).
 */
export function tooltipPosition(
  anchor: ITooltipAnchor,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): { left: number; top: number } {
  const centered = anchor.left + anchor.width / 2 - size.width / 2;
  const maxLeft = viewport.width - size.width - TOOLTIP_GUTTER_PX;
  const left = Math.max(TOOLTIP_GUTTER_PX, Math.min(centered, maxLeft));
  const below = anchor.top + anchor.height + TOOLTIP_GAP_PX;
  const fitsBelow = below + size.height <= viewport.height - TOOLTIP_GUTTER_PX;
  const top = fitsBelow
    ? below
    : Math.max(TOOLTIP_GUTTER_PX, anchor.top - TOOLTIP_GAP_PX - size.height);
  return { left: Math.round(left), top: Math.round(top) };
}

/**
 * Viewport box of an element, in the shape the tooltip takes.
 */
export function anchorOf(element: Element): ITooltipAnchor {
  const rect = element.getBoundingClientRect();
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}
