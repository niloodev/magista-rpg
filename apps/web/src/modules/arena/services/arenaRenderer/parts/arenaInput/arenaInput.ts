import { clampToMap, type IArenaPoint } from "@magista/shared";
import { type FederatedPointerEvent, Graphics } from "pixi.js";

import {
  ARENA_CLICK_SLOP,
  ARENA_COLORS,
  ARENA_WHEEL_SENSITIVITY,
} from "../../arenaRenderer.constants";
import type { IArenaCamera } from "../../arenaRenderer.types";
import {
  distance,
  isEditableTarget,
  scaleTokenSize,
  screenToWorld,
  tokensInRect,
  zoomAt,
} from "../../arenaRenderer.utils";
import type { IResizeState, ArenaBoard } from "../arenaBoard";
import type { ArenaFogLayer } from "../arenaFogLayer";
import { ArenaLongPress } from "../arenaLongPress";
import type { ArenaSelectionFrame } from "../arenaSelectionFrame";
import type { ArenaTokenPainter } from "../arenaTokenPainter";
import type { ArenaTokenViews } from "../arenaTokenViews";

interface IMarqueeState {
  pointerId: number;
  start: IArenaPoint;
  current: IArenaPoint;
  additive: boolean;
  moved: boolean;
}

interface IPanState {
  pointerId: number;
  start: IArenaPoint;
  camera: IArenaCamera;
  moved: boolean;
  /** A right click: opens the menu of the token under it (or of the map) when it comes up without dragging. */
  menu: boolean;
  menuTokenId: string | null;
}

/**
 * Shift, Ctrl (or Cmd) while clicking adds to or removes from the selection.
 */
function togglesSelection(event: FederatedPointerEvent): boolean {
  return event.shiftKey || event.ctrlKey || event.metaKey;
}

/**
 * Mouse, touch and keyboard on the board: pan, zoom, pinch, dragging and resizing tokens, area selection, long
 * press and the fog brush.
 */
export class ArenaInput {
  private readonly pointers = new Map<number, IArenaPoint>();
  readonly marqueeBox = new Graphics();
  /** A finger resting on a token opens its menu, as the right click does; moving or lifting it gives up. */
  private readonly longPress = new ArenaLongPress<{ tokenId: string; client: IArenaPoint }>(
    ({ tokenId, client }) => {
      if (!this.board.tokens.has(tokenId)) return;
      this.cancelGesture();
      this.swallowNextMenu();
      this.swallowRelease();
      this.board.options.callbacks.onTokenMenu(tokenId, client);
    },
  );
  private marquee: IMarqueeState | null = null;
  private spaceHeld = false;
  private pan: IPanState | null = null;
  lastClient: IArenaPoint | null = null;
  private pinch: { distance: number; camera: IArenaCamera } | null = null;

  constructor(
    private readonly board: ArenaBoard,
    private readonly fog: ArenaFogLayer,
    private readonly painter: ArenaTokenPainter,
    private readonly views: ArenaTokenViews,
    private readonly selectionFrame: ArenaSelectionFrame,
  ) {
    const { app } = board;
    for (const handle of selectionFrame.handles) handle.on("pointerdown", this.onHandleDown);
    app.stage.eventMode = "static";
    app.stage.hitArea = app.screen;
    app.stage.on("pointerdown", this.onStageDown);
    app.stage.on("globalpointermove", this.onPointerMove);
    app.stage.on("pointerup", this.onPointerUp);
    app.stage.on("pointerupoutside", this.onPointerUp);
    app.stage.on("pointercancel", this.onPointerCancel);
    app.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    app.canvas.addEventListener("contextmenu", this.preventMenu);
    app.canvas.addEventListener("pointerleave", this.fog.onCanvasLeave);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onWindowBlur);
  }

  private startPan(event: FederatedPointerEvent, menuTokenId: string | null = null): void {
    this.pan = {
      pointerId: event.pointerId,
      start: { x: event.global.x, y: event.global.y },
      camera: { ...this.board.camera },
      moved: false,
      menu: event.button === 2,
      menuTokenId: event.button === 2 ? menuTokenId : null,
    };
    this.board.app.canvas.style.cursor = "grabbing";
  }

  private trackPointer(event: FederatedPointerEvent): void {
    this.pointers.set(event.pointerId, { x: event.global.x, y: event.global.y });
    if (this.pointers.size === 2) {
      this.cancelGesture();
      this.pinch = { distance: this.pointerDistance(), camera: { ...this.board.camera } };
    }
  }

  private pointerDistance(): number {
    const [first, second] = [...this.pointers.values()];
    if (!first || !second) return 0;
    return Math.hypot(first.x - second.x, first.y - second.y);
  }

  private wantsPan(event: FederatedPointerEvent): boolean {
    return event.button === 1 || event.button === 2 || (event.button === 0 && this.spaceHeld);
  }

  onTokenDown(tokenId: string, event: FederatedPointerEvent): void {
    event.stopPropagation();
    this.trackPointer(event);
    if (this.pinch) return;
    if (this.wantsPan(event)) {
      this.startPan(event, tokenId);
      return;
    }
    if (event.button !== 0) return;
    if (this.fog.brush && this.fog.clouds) {
      this.fog.startPaint(event);
      return;
    }
    if (togglesSelection(event)) {
      this.board.options.callbacks.onSelect([tokenId], "toggle");
      return;
    }
    const group = this.board.selection.has(tokenId) ? [...this.board.selection] : [tokenId];
    if (!this.board.selection.has(tokenId)) {
      this.views.applySelection(new Set(group));
      this.board.options.callbacks.onSelect(group, "replace");
    }
    if (event.pointerType === "touch") {
      this.longPress.start(event.pointerId, event.global, {
        tokenId,
        client: { x: event.clientX, y: event.clientY },
      });
    }
    const point = this.board.worldPoint(event);
    const offsets = new Map<string, IArenaPoint>();
    for (const id of group) {
      const view = this.board.tokens.get(id);
      if (!view?.data.controllable) continue;
      offsets.set(id, { x: point.x - view.target.x, y: point.y - view.target.y });
      this.board.tokenLayer.addChild(view.container);
    }
    if (offsets.size === 0) return;
    this.board.drag = {
      pointerId: event.pointerId,
      tokenId,
      offsets,
      start: { x: event.global.x, y: event.global.y },
      moves: [],
      moved: false,
    };
    this.board.app.canvas.style.cursor = "grabbing";
  }

  private onStageDown = (event: FederatedPointerEvent): void => {
    this.trackPointer(event);
    if (this.pinch) return;
    if (this.wantsPan(event)) {
      this.startPan(event);
      return;
    }
    if (event.button !== 0) return;
    if (this.fog.brush && this.fog.clouds) {
      this.fog.startPaint(event);
      return;
    }
    if (event.pointerType === "touch") {
      this.startPan(event);
      return;
    }
    const start = { x: event.global.x, y: event.global.y };
    this.marquee = {
      pointerId: event.pointerId,
      start,
      current: start,
      additive: togglesSelection(event),
      moved: false,
    };
  };

  private onPointerMove = (event: FederatedPointerEvent): void => {
    this.lastClient = { x: event.client.x, y: event.client.y };
    if (this.fog.brush) {
      this.fog.brushClient = this.lastClient;
      this.fog.drawBrushCursor();
      this.board.invalidate();
    }
    const paint = this.fog.paint;
    if (paint && paint.pointerId === event.pointerId) {
      this.fog.paintTo(this.board.worldPoint(event), false);
      return;
    }
    if (this.pointers.has(event.pointerId))
      this.pointers.set(event.pointerId, { x: event.global.x, y: event.global.y });
    if (this.pinch && this.pointers.size === 2) {
      const [first, second] = [...this.pointers.values()];
      if (!first || !second || this.pinch.distance === 0) return;
      const middle = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
      this.board.camera = zoomAt(
        this.pinch.camera,
        this.pointerDistance() / this.pinch.distance,
        middle,
      );
      this.board.applyCamera();
      return;
    }
    const screen = { x: event.global.x, y: event.global.y };
    if (this.longPress.holds(event.pointerId, screen)) return;
    const resize = this.board.resize;
    if (resize && resize.pointerId === event.pointerId) {
      this.applyResize(resize, screen);
      return;
    }
    const drag = this.board.drag;
    if (drag && drag.pointerId === event.pointerId) {
      if (!drag.moved && distance(screen, drag.start) < ARENA_CLICK_SLOP) return;
      drag.moved = true;
      const world = this.board.worldPoint(event);
      drag.moves = [...drag.offsets].flatMap(([tokenId, offset]) => {
        const view = this.board.tokens.get(tokenId);
        if (!view) return [];
        const point = clampToMap(
          { x: world.x - offset.x, y: world.y - offset.y },
          this.board.bounds,
        );
        view.target = { ...point };
        view.display = { ...point };
        return [{ tokenId, ...point }];
      });
      this.board.invalidate();
      return;
    }
    const marquee = this.marquee;
    if (marquee && marquee.pointerId === event.pointerId) {
      if (!marquee.moved && distance(screen, marquee.start) < ARENA_CLICK_SLOP) return;
      marquee.moved = true;
      marquee.current = screen;
      this.drawMarquee(marquee);
      return;
    }
    const pan = this.pan;
    if (pan && pan.pointerId === event.pointerId) {
      if (!pan.moved && distance(screen, pan.start) < ARENA_CLICK_SLOP) return;
      pan.moved = true;
      this.board.camera = {
        ...pan.camera,
        x: pan.camera.x + screen.x - pan.start.x,
        y: pan.camera.y + screen.y - pan.start.y,
      };
      this.board.applyCamera();
    }
  };

  private onPointerUp = (event: FederatedPointerEvent): void => {
    this.longPress.stop();
    this.pointers.delete(event.pointerId);
    if (this.fog.paint && this.fog.paint.pointerId === event.pointerId) {
      this.fog.paint = null;
      return;
    }
    if (this.pinch) {
      if (this.pointers.size < 2) this.pinch = null;
      return;
    }
    const resize = this.board.resize;
    if (resize && resize.pointerId === event.pointerId) {
      this.board.resize = null;
      this.finishResize(resize);
      return;
    }
    const drag = this.board.drag;
    if (drag && drag.pointerId === event.pointerId) {
      this.board.drag = null;
      this.restoreCursor();
      if (drag.moved && drag.moves.length > 0) this.board.options.callbacks.onDrop(drag.moves);
      else if (!drag.moved && this.board.selection.size > 1) {
        this.views.applySelection(new Set([drag.tokenId]));
        this.board.options.callbacks.onSelect([drag.tokenId], "replace");
      }
      return;
    }
    const marquee = this.marquee;
    if (marquee && marquee.pointerId === event.pointerId) {
      this.marquee = null;
      this.marqueeBox.clear();
      this.board.invalidate();
      if (!marquee.moved) {
        if (!marquee.additive) this.board.options.callbacks.onSelect([], "replace");
        return;
      }
      const corners = [marquee.start, marquee.current].map((point) =>
        screenToWorld(this.board.camera, point),
      );
      const picked = tokensInRect(
        [...this.board.tokens.values()].map((view) => ({ id: view.data.id, ...view.target })),
        corners[0] ?? marquee.start,
        corners[1] ?? marquee.current,
      );
      this.board.options.callbacks.onSelect(picked, marquee.additive ? "add" : "replace");
      return;
    }
    const pan = this.pan;
    if (pan && pan.pointerId === event.pointerId) {
      this.pan = null;
      this.restoreCursor();
      if (!pan.moved && pan.menu) {
        const tokenId =
          pan.menuTokenId && this.board.tokens.has(pan.menuTokenId) ? pan.menuTokenId : null;
        this.swallowNextMenu();
        this.board.options.callbacks.onTokenMenu(tokenId, { x: event.clientX, y: event.clientY });
      }
    }
  };

  private onPointerCancel = (event: FederatedPointerEvent): void => {
    this.pointers.delete(event.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    this.cancelGesture();
  };

  private onHandleDown = (event: FederatedPointerEvent): void => {
    event.stopPropagation();
    this.trackPointer(event);
    if (this.pinch || event.button !== 0) return;
    const box = this.selectionFrame.selectionBox();
    if (!box) return;
    const center = {
      x: ((box.left + box.right) / 2) * this.board.camera.scale + this.board.camera.x,
      y: ((box.top + box.bottom) / 2) * this.board.camera.scale + this.board.camera.y,
    };
    const sizes = new Map<string, number>();
    for (const id of this.board.selection) {
      const view = this.board.tokens.get(id);
      if (view) sizes.set(id, view.data.size);
    }
    this.board.resize = {
      pointerId: event.pointerId,
      center,
      startDistance: Math.max(distance(center, { x: event.global.x, y: event.global.y }), 1),
      sizes,
    };
  };

  private applyResize(resize: IResizeState, screen: IArenaPoint): void {
    const factor = distance(resize.center, screen) / resize.startDistance;
    for (const [id, size] of resize.sizes) {
      const view = this.board.tokens.get(id);
      if (!view) continue;
      view.data = { ...view.data, size: scaleTokenSize(size, factor) };
      this.painter.drawToken(view);
    }
    this.board.invalidate();
  }

  private finishResize(resize: IResizeState): void {
    const updates = [...resize.sizes].flatMap(([id, before]) => {
      const size = this.board.tokens.get(id)?.data.size;
      return size !== undefined && size !== before ? [{ id, size }] : [];
    });
    if (updates.length > 0) this.board.options.callbacks.onResize(updates);
  }

  private cancelGesture(): void {
    this.longPress.stop();
    if (this.board.resize) {
      for (const [id, size] of this.board.resize.sizes) {
        const view = this.board.tokens.get(id);
        if (!view) continue;
        view.data = { ...view.data, size };
        this.painter.drawToken(view);
      }
      this.board.resize = null;
    }
    if (this.board.drag) {
      for (const id of this.board.drag.offsets.keys()) {
        const view = this.board.tokens.get(id);
        if (view) view.target = { x: view.data.x, y: view.data.y };
      }
    }
    this.board.drag = null;
    this.pan = null;
    this.fog.paint = null;
    this.marquee = null;
    this.marqueeBox.clear();
    this.restoreCursor();
    this.board.invalidate();
  }

  private drawMarquee({ start, current }: IMarqueeState): void {
    const x = Math.min(start.x, current.x);
    const y = Math.min(start.y, current.y);
    const width = Math.abs(current.x - start.x);
    const height = Math.abs(current.y - start.y);
    this.marqueeBox
      .clear()
      .rect(x, y, width, height)
      .fill({ color: ARENA_COLORS.ruby500, alpha: 0.12 })
      .stroke({ width: 1, color: ARENA_COLORS.ruby400, alpha: 0.9 });
    this.board.invalidate();
  }

  private restoreCursor(): void {
    this.board.app.canvas.style.cursor = this.spaceHeld
      ? "grab"
      : this.fog.brush
        ? "crosshair"
        : "";
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.code !== "Space" || event.repeat || isEditableTarget(event.target)) return;
    if (
      !this.board.host.contains(document.activeElement) &&
      document.activeElement !== document.body
    )
      return;
    event.preventDefault();
    this.spaceHeld = true;
    if (!this.pan) this.board.app.canvas.style.cursor = "grab";
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (event.code !== "Space") return;
    this.spaceHeld = false;
    if (!this.pan) this.restoreCursor();
  };

  private onWindowBlur = (): void => {
    this.spaceHeld = false;
    this.pointers.clear();
    this.pinch = null;
    this.cancelGesture();
  };

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.board.cameraTween = null;
    const rect = this.board.app.canvas.getBoundingClientRect();
    const factor = Math.exp(-event.deltaY * ARENA_WHEEL_SENSITIVITY);
    this.board.camera = zoomAt(this.board.camera, factor, {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
    this.board.applyCamera();
  };

  /**
   * Blocks the browser menu of this right click wherever it lands: on Windows it fires after the button comes
   * up, when "Dano ou cura" is already open under the pointer.
   */
  private swallowNextMenu(): void {
    const swallow = (event: Event) => {
      event.preventDefault();
      window.removeEventListener("contextmenu", swallow, true);
    };
    window.addEventListener("contextmenu", swallow, true);
    window.setTimeout(() => window.removeEventListener("contextmenu", swallow, true), 600);
  }

  /**
   * Stops the mouse events the browser makes up when the finger of a long press lifts: they would take the focus out
   * of the menu that just opened.
   */
  private swallowRelease(): void {
    const { canvas } = this.board.app;
    const release = (event: TouchEvent) => {
      if (event.type === "touchend" && event.cancelable) event.preventDefault();
      canvas.removeEventListener("touchend", release);
      canvas.removeEventListener("touchcancel", release);
    };
    canvas.addEventListener("touchend", release, { passive: false });
    canvas.addEventListener("touchcancel", release);
  }

  private preventMenu = (event: Event): void => {
    event.preventDefault();
  };

  destroy(): void {
    const { canvas } = this.board.app;
    canvas.removeEventListener("pointerleave", this.fog.onCanvasLeave);
    canvas.removeEventListener("wheel", this.onWheel);
    this.longPress.stop();
    canvas.removeEventListener("contextmenu", this.preventMenu);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onWindowBlur);
  }
}
