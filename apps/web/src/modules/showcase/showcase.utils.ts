import type { IRollResult, IShowcase } from "@magista/shared";

import { SHOWCASE_ZOOM } from "./showcase.constants";

/**
 * Showcase behind a feed card, to open the viewer again from the history.
 */
export function showcaseFromRoll(roll: IRollResult): IShowcase | null {
  if (!roll.image) return null;
  return {
    id: roll.image.showcaseId,
    assetId: "",
    title: roll.title,
    imageUrl: roll.image.url,
    thumbUrl: roll.image.thumbUrl,
    width: roll.image.width,
    height: roll.image.height,
    audience: roll.restricted ? "some" : "table",
    shownAt: roll.createdAt,
  };
}

/**
 * Keeps the zoom in range.
 */
export function clampZoom(scale: number): number {
  return Math.min(SHOWCASE_ZOOM.max, Math.max(SHOWCASE_ZOOM.min, scale));
}

/**
 * Pan that keeps the zoomed image covering the view: the image may move at most the extra size it gained.
 */
export function clampPan(
  pan: { x: number; y: number },
  scale: number,
  view: { width: number; height: number },
): { x: number; y: number } {
  const limitX = ((scale - 1) * view.width) / 2;
  const limitY = ((scale - 1) * view.height) / 2;
  return {
    x: Math.min(limitX, Math.max(-limitX, pan.x)) + 0,
    y: Math.min(limitY, Math.max(-limitY, pan.y)) + 0,
  };
}

/**
 * Zooms keeping the point under the cursor still (`point` relative to the view center).
 */
export function zoomAt(
  current: { scale: number; x: number; y: number },
  nextScale: number,
  point: { x: number; y: number },
  view: { width: number; height: number },
): { scale: number; x: number; y: number } {
  const scale = clampZoom(nextScale);
  const ratio = scale / current.scale;
  const pan = clampPan(
    { x: point.x - (point.x - current.x) * ratio, y: point.y - (point.y - current.y) * ratio },
    scale,
    view,
  );
  return { scale, ...pan };
}
