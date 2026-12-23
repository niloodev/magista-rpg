"use client";

import { useLayoutEffect } from "react";

import { SHOWCASE_BAR_AREA_VARS } from "@/modules/showcase/showcase.constants";

/**
 * Keeps the GM's showcase bar centered between the side panels of the page that calls it, instead of on the
 * whole window. The panels go in as pixels from each edge, through CSS variables, so resizing one does not
 * render the bar again; pass null while there is no bar, so nothing is written.
 */
export function useShowcaseBarArea(area: { left: number; right: number } | null) {
  const left = area?.left ?? 0;
  const right = area?.right ?? 0;

  useLayoutEffect(() => {
    if (!left && !right) return;
    const { style } = document.documentElement;
    style.setProperty(SHOWCASE_BAR_AREA_VARS.left, `${left}px`);
    style.setProperty(SHOWCASE_BAR_AREA_VARS.right, `${right}px`);
    return () => {
      style.removeProperty(SHOWCASE_BAR_AREA_VARS.left);
      style.removeProperty(SHOWCASE_BAR_AREA_VARS.right);
    };
  }, [left, right]);
}
