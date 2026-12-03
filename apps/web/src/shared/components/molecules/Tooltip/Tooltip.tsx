"use client";

import { createPortal } from "react-dom";

import { useTooltip } from "./Tooltip.hook";
import type { TooltipProps } from "./Tooltip.types";

export function Tooltip({ text, anchor }: TooltipProps) {
  const { ref, position } = useTooltip(anchor);
  if (!anchor) return null;
  return createPortal(
    <div
      ref={ref}
      aria-hidden="true"
      style={position ?? { left: 0, top: 0, visibility: "hidden" }}
      className="pointer-events-none fixed z-[90] max-w-64 truncate animate-overlay-in border border-primary/40 bg-void-800/95 px-2.5 py-1 font-sans text-xs font-semibold whitespace-nowrap text-foreground shadow-[0_8px_24px_rgba(0,0,0,0.6)]"
    >
      {text}
    </div>,
    document.body,
  );
}
