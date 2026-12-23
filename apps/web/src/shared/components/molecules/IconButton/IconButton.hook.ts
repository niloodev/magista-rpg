"use client";

import { useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from "react";

import { anchorOf, type ITooltipAnchor } from "@/shared/components/molecules/Tooltip";

import type { IconButtonProps } from "./IconButton.types";

/**
 * Shows the name of an icon button on hover and on keyboard focus. Pressing it or Esc hides the tooltip: what it
 * does may move, disable or remove the button, and then the pointer never "leaves".
 */
export function useIconButton({
  onPointerDown,
  onKeyDown,
}: Pick<IconButtonProps, "onPointerDown" | "onKeyDown">) {
  const [anchor, setAnchor] = useState<ITooltipAnchor | null>(null);
  const hide = () => setAnchor(null);
  return {
    anchor,
    handlers: {
      onPointerEnter: (event: PointerEvent<HTMLButtonElement>) => {
        if (event.pointerType !== "touch") setAnchor(anchorOf(event.currentTarget));
      },
      onPointerLeave: hide,
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        hide();
        onPointerDown?.(event);
      },
      onFocus: (event: FocusEvent<HTMLButtonElement>) => {
        if (event.currentTarget.matches(":focus-visible")) setAnchor(anchorOf(event.currentTarget));
      },
      onBlur: hide,
      onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
        if (["Escape", "Enter", " "].includes(event.key)) hide();
        onKeyDown?.(event);
      },
    },
  };
}
