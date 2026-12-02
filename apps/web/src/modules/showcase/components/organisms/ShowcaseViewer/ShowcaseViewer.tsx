"use client";

import Image from "next/image";

import { SHOWCASE_TEXTS } from "@/modules/showcase/showcase.constants";
import { Icon } from "@/shared/components/atoms";

import { VIEWER_BUTTON_CLASS } from "./ShowcaseViewer.constants";
import { useShowcaseViewer } from "./ShowcaseViewer.hook";

/**
 * Full screen viewer of the image the GM shows: dark backdrop, the title in gold on top with the zoom and
 * close buttons, and the image whole in the middle (the thumbnail blurred until the full image loads).
 */
export function ShowcaseViewer() {
  const {
    hintId,
    showcase,
    dialogRef,
    stageRef,
    label,
    subtitle,
    fullUrl,
    thumbUrl,
    loaded,
    onLoaded,
    transform,
    zoomed,
    canZoomIn,
    zoomIn,
    zoomOut,
    fit,
    close,
    onCancel,
    onKeyDown,
    stageHandlers,
  } = useShowcaseViewer();
  return (
    <dialog
      ref={dialogRef}
      onCancel={onCancel}
      onKeyDown={onKeyDown}
      aria-label={label}
      aria-describedby={hintId}
      className="fixed inset-0 m-0 h-dvh max-h-none w-dvw max-w-none overflow-hidden bg-transparent p-0 text-foreground backdrop:bg-black/90 open:animate-overlay-in"
    >
      {showcase && (
        <div className="relative h-full w-full bg-[radial-gradient(ellipse_at_center,rgba(92,11,37,0.25),rgba(0,0,0,0.92)_70%)]">
          <div
            ref={stageRef}
            {...stageHandlers}
            className={`absolute inset-0 touch-none select-none ${zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
          >
            <div className="absolute inset-x-4 top-20 bottom-6 animate-dice-in sm:inset-x-10">
              <div className="absolute inset-0 will-change-transform" style={{ transform }}>
                {thumbUrl && !loaded && (
                  <Image
                    src={thumbUrl}
                    alt=""
                    aria-hidden="true"
                    fill
                    sizes="100vw"
                    unoptimized
                    draggable={false}
                    className="object-contain blur-sm lite:blur-none"
                  />
                )}
                {fullUrl && (
                  <Image
                    src={fullUrl}
                    alt={label}
                    fill
                    sizes="100vw"
                    unoptimized
                    priority
                    draggable={false}
                    onLoad={onLoaded}
                    className={`object-contain transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
                  />
                )}
              </div>
            </div>
          </div>
          <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-4 bg-gradient-to-b from-black/85 to-transparent px-4 pt-4 pb-10 sm:px-6">
            <div className="min-w-0">
              <p className="font-sans text-xs font-semibold tracking-[0.12em] text-gold-300 uppercase">
                {subtitle}
              </p>
              {showcase.title && (
                <h2 className="truncate font-serif text-2xl tracking-wide text-gold-200">
                  {showcase.title}
                </h2>
              )}
              <p id={hintId} className="sr-only">
                {SHOWCASE_TEXTS.viewerHint}
              </p>
            </div>
            <div className="pointer-events-auto flex shrink-0 gap-2">
              <button
                type="button"
                onClick={zoomOut}
                disabled={!zoomed}
                aria-label={SHOWCASE_TEXTS.zoomOut}
                className={`${VIEWER_BUTTON_CLASS} max-sm:hidden`}
              >
                <Icon name="zoom-out" size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={zoomIn}
                disabled={!canZoomIn}
                aria-label={SHOWCASE_TEXTS.zoomIn}
                className={`${VIEWER_BUTTON_CLASS} max-sm:hidden`}
              >
                <Icon name="zoom-in" size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={fit}
                disabled={!zoomed}
                aria-label={SHOWCASE_TEXTS.fit}
                className={`${VIEWER_BUTTON_CLASS} max-sm:hidden`}
              >
                <Icon name="maximize" size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={close}
                aria-label={SHOWCASE_TEXTS.close}
                data-autofocus
                className={VIEWER_BUTTON_CLASS}
              >
                <Icon name="x" size={20} aria-hidden="true" />
              </button>
            </div>
          </header>
        </div>
      )}
    </dialog>
  );
}
