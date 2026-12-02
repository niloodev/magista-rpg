"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type SyntheticEvent,
  type WheelEvent,
} from "react";

import { toMediaUrl } from "@/core/services/http";
import { SHOWCASE_TEXTS, SHOWCASE_ZOOM } from "@/modules/showcase/showcase.constants";
import { clampPan, zoomAt } from "@/modules/showcase/showcase.utils";
import { useApp } from "@/modules/shell/store";

const FIT = { scale: 1, x: 0, y: 0 };

/**
 * The full screen viewer of a showcase: a native modal dialog (focus trap, Esc closes, focus returns), the
 * thumbnail at once and the full image over it when it loads, and zoom and pan by wheel, drag, pinch, double
 * click, the buttons or the keys + - 0.
 */
export function useShowcaseViewer() {
  const hintId = useId();
  const showcase = useApp((state) => state.showcase.viewing);
  const closeShowcase = useApp((state) => state.closeShowcase);
  const isGm = useApp((state) => state.session.data?.account.role === "GM");
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const showcaseId = showcase?.id ?? null;
  const [stored, setStored] = useState({ key: showcaseId, ...FIT });
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const view = stored.key === showcaseId ? stored : FIT;
  const loaded = loadedId !== null && loadedId === showcaseId;

  const setView = useCallback(
    (
      next:
        | { scale: number; x: number; y: number }
        | ((current: { scale: number; x: number; y: number }) => {
            scale: number;
            x: number;
            y: number;
          }),
    ) =>
      setStored((previous) => {
        const base = previous.key === showcaseId ? previous : { key: showcaseId, ...FIT };
        const value = typeof next === "function" ? next(base) : next;
        if (
          previous.key === showcaseId &&
          value.scale === previous.scale &&
          value.x === previous.x &&
          value.y === previous.y
        )
          return previous;
        return { key: showcaseId, scale: value.scale, x: value.x, y: value.y };
      }),
    [showcaseId],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!showcaseId || !dialog) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const held = pointers.current;
    return () => {
      held.clear();
      if (dialog.open) dialog.close();
      if (previous?.isConnected) previous.focus();
    };
  }, [showcaseId]);

  const close = useCallback(() => closeShowcase(), [closeShowcase]);

  const stageSize = () => {
    const rect = stageRef.current?.getBoundingClientRect();
    return rect
      ? { rect, view: { width: rect.width, height: rect.height } }
      : { rect: null, view: { width: 1, height: 1 } };
  };

  const pointOf = (clientX: number, clientY: number) => {
    const { rect } = stageSize();
    return rect
      ? { x: clientX - (rect.left + rect.width / 2), y: clientY - (rect.top + rect.height / 2) }
      : { x: 0, y: 0 };
  };

  const zoomBy = (factor: number, point = { x: 0, y: 0 }) =>
    setView((current) => zoomAt(current, current.scale * factor, point, stageSize().view));

  const onWheel = (event: WheelEvent<HTMLDivElement>) =>
    zoomBy(Math.exp(-event.deltaY * SHOWCASE_ZOOM.wheel), pointOf(event.clientX, event.clientY));

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const before = pointers.current.get(event.pointerId);
    if (!before) return;
    const after = { x: event.clientX, y: event.clientY };
    const others = [...pointers.current.entries()].filter(([id]) => id !== event.pointerId);
    pointers.current.set(event.pointerId, after);
    const other = others[0]?.[1];
    if (other) {
      const was = Math.hypot(before.x - other.x, before.y - other.y);
      const now = Math.hypot(after.x - other.x, after.y - other.y);
      if (was > 0) zoomBy(now / was, pointOf((after.x + other.x) / 2, (after.y + other.y) / 2));
      return;
    }
    setView((current) =>
      current.scale <= 1
        ? current
        : {
            ...current,
            ...clampPan(
              { x: current.x + after.x - before.x, y: current.y + after.y - before.y },
              current.scale,
              stageSize().view,
            ),
          },
    );
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
  };

  const onDoubleClick = (event: { clientX: number; clientY: number }) =>
    setView((current) =>
      current.scale > 1
        ? FIT
        : zoomAt(
            current,
            SHOWCASE_ZOOM.double,
            pointOf(event.clientX, event.clientY),
            stageSize().view,
          ),
    );

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === "+" || event.key === "=") zoomBy(SHOWCASE_ZOOM.step);
    else if (event.key === "-") zoomBy(1 / SHOWCASE_ZOOM.step);
    else if (event.key === "0") setView(FIT);
    else return;
    event.preventDefault();
  };

  const onCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    close();
  };

  return {
    hintId,
    showcase,
    dialogRef,
    stageRef,
    label: showcase?.title || SHOWCASE_TEXTS.byGm,
    subtitle: isGm
      ? showcase?.audience === "some"
        ? SHOWCASE_TEXTS.toSome
        : SHOWCASE_TEXTS.toTable
      : showcase?.audience === "some"
        ? SHOWCASE_TEXTS.forYou
        : SHOWCASE_TEXTS.byGm,
    fullUrl: toMediaUrl(showcase?.imageUrl ?? null),
    thumbUrl: toMediaUrl(showcase?.thumbUrl ?? null),
    loaded,
    onLoaded: () => setLoadedId(showcaseId),
    transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
    zoomed: view.scale > 1,
    canZoomIn: view.scale < SHOWCASE_ZOOM.max,
    zoomIn: () => zoomBy(SHOWCASE_ZOOM.step),
    zoomOut: () => zoomBy(1 / SHOWCASE_ZOOM.step),
    fit: () => setView(FIT),
    close,
    onCancel,
    onKeyDown,
    stageHandlers: {
      onWheel,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onDoubleClick,
    },
  };
}
