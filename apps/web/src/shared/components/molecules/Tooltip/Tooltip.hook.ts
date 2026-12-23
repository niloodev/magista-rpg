"use client";

import { useLayoutEffect, useRef, useState } from "react";

import type { ITooltipAnchor } from "./Tooltip.types";
import { tooltipPosition } from "./Tooltip.utils";

/**
 * Shows the tooltip in the top layer, measures it and places it next to its anchor, inside the viewport.
 */
export function useTooltip(anchor: ITooltipAnchor | null) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!anchor || !element) {
      setPosition(null);
      return;
    }
    if (!element.matches(":popover-open")) element.showPopover();
    setPosition(
      tooltipPosition(
        anchor,
        { width: element.offsetWidth, height: element.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    );
  }, [anchor]);

  return { ref, position };
}
