import { WORLD_MAP_BOARD, clampToWorld, type IArenaPoint } from "@magista/shared";
import { type FederatedPointerEvent, Graphics } from "pixi.js";

import { ArenaWorldClouds } from "@/modules/arena/services/arenaWorldClouds";

import { ARENA_BRUSH_CURSOR } from "../../arenaRenderer.constants";
import type { IArenaWorldBrush } from "../../arenaRenderer.types";
import { distance, screenToWorld } from "../../arenaRenderer.utils";
import type { ArenaBoard } from "../arenaBoard";

interface IPaintState {
  pointerId: number;
  last: IArenaPoint;
}

/**
 * The clouds and the fog of the world map, and the brush the GM paints the fog with.
 */
export class ArenaFogLayer {
  clouds: ArenaWorldClouds | null = null;
  private worldFog: Uint8Array | null = null;
  private fogAlpha = 1;
  brush: IArenaWorldBrush | null = null;
  paint: IPaintState | null = null;
  readonly brushCursor = new Graphics();
  brushClient: IArenaPoint | null = null;

  constructor(private readonly board: ArenaBoard) {}

  /** Creates the clouds of the world map when it shows, and drops them when a scene takes its place. */
  syncClouds(): void {
    if (this.board.sceneKind === "world" && !this.clouds) {
      this.clouds = new ArenaWorldClouds({
        lite: this.board.options.lite,
        board: WORLD_MAP_BOARD,
        seed: this.board.effectSeed++,
      });
      this.board.world.addChildAt(
        this.clouds.layer,
        this.board.world.getChildIndex(this.board.tokenLayer),
      );
      this.clouds.setFogAlpha(this.fogAlpha);
      if (this.worldFog) this.clouds.setFog(this.worldFog);
      this.fitClouds();
    } else if (this.board.sceneKind !== "world" && this.clouds) {
      this.clouds.destroy();
      this.clouds = null;
    }
  }

  setWorldFog = (fog: Uint8Array | null, alpha: number): void => {
    const changed = fog !== this.worldFog;
    this.worldFog = fog;
    this.fogAlpha = alpha;
    if (this.clouds) {
      if (changed && fog) this.clouds.setFog(fog);
      this.clouds.setFogAlpha(alpha);
    }
    this.board.invalidate();
  };

  setBrush = (brush: IArenaWorldBrush | null): void => {
    this.brush = brush;
    if (!brush) this.paint = null;
    this.drawBrushCursor();
    this.board.app.canvas.style.cursor = brush ? "crosshair" : "";
    this.board.invalidate();
  };

  /** Keeps the cloud cover on the part of the world on screen. */
  fitClouds(): void {
    if (!this.clouds) return;
    const { width, height } = this.board.viewport();
    const topLeft = screenToWorld(this.board.camera, { x: 0, y: 0 });
    const bottomRight = screenToWorld(this.board.camera, { x: width, y: height });
    this.clouds.fitView({
      x: topLeft.x,
      y: topLeft.y,
      width: bottomRight.x - topLeft.x,
      height: bottomRight.y - topLeft.y,
    });
  }

  drawBrushCursor(): void {
    this.brushCursor.clear();
    const brush = this.brush;
    const client = this.brushClient;
    if (!brush || !client || this.board.sceneKind !== "world") return;
    const rect = this.board.app.canvas.getBoundingClientRect();
    this.brushCursor
      .circle(client.x - rect.left, client.y - rect.top, brush.radius * this.board.camera.scale)
      .stroke({
        width: ARENA_BRUSH_CURSOR.width,
        color: brush.mode === "hide" ? ARENA_BRUSH_CURSOR.hide : ARENA_BRUSH_CURSOR.reveal,
        alpha: 0.9,
      });
  }

  /** Paints the fog from the last brush point to `point` (locally at once, and reported to the page). */
  paintTo(point: IArenaPoint, first: boolean): void {
    const brush = this.brush;
    const paint = this.paint;
    if (!brush || !paint || !this.clouds) return;
    const next = clampToWorld(point);
    if (!first && distance(next, paint.last) < brush.radius * 0.2) return;
    const stroke = {
      mode: brush.mode,
      radius: brush.radius,
      points: first ? [next] : [paint.last, next],
    };
    paint.last = next;
    this.clouds.paint(stroke);
    this.board.options.callbacks.onFogStroke(stroke);
    this.board.invalidate();
  }

  startPaint(event: FederatedPointerEvent): void {
    const point = this.board.worldPoint(event);
    this.paint = { pointerId: event.pointerId, last: clampToWorld(point) };
    this.paintTo(point, true);
  }

  onCanvasLeave = (): void => {
    this.brushClient = null;
    this.drawBrushCursor();
    this.board.invalidate();
  };

  destroy(): void {
    this.clouds?.destroy();
    this.clouds = null;
  }
}
