"use client";

import {
  useEffect,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";

import { anchorOf, type ITooltipAnchor } from "@/shared/components/molecules/Tooltip";

import { HINT_TOUCH_MS } from "./HintTrigger.constants";

/** Explanation on hover, on keyboard focus and on tap (tap again, Esc or a few seconds hide it). */
export function useHintTrigger() {
  const [anchor, setAnchor] = useState<ITooltipAnchor | null>(null);
  const [tapped, setTapped] = useState(false);
  const hide = () => {
    setAnchor(null);
    setTapped(false);
  };

  useEffect(() => {
    if (!tapped) return;
    const timer = window.setTimeout(() => {
      setAnchor(null);
      setTapped(false);
    }, HINT_TOUCH_MS);
    return () => window.clearTimeout(timer);
  }, [tapped]);

  return {
    anchor,
    handlers: {
      onPointerEnter: (event: PointerEvent<HTMLButtonElement>) => {
        if (event.pointerType !== "touch") setAnchor(anchorOf(event.currentTarget));
      },
      onPointerLeave: (event: PointerEvent<HTMLButtonElement>) => {
        if (event.pointerType !== "touch") hide();
      },
      onClick: (event: MouseEvent<HTMLButtonElement>) => {
        if (tapped) return hide();
        setAnchor(anchorOf(event.currentTarget));
        setTapped(true);
      },
      onFocus: (event: FocusEvent<HTMLButtonElement>) => {
        if (event.currentTarget.matches(":focus-visible")) setAnchor(anchorOf(event.currentTarget));
      },
      onBlur: hide,
      onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
        if (event.key === "Escape") hide();
      },
    },
  };
}
