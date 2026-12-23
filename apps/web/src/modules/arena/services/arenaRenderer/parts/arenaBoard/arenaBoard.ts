import { WORLD_PARTY_ID, type IArenaBounds, type IArenaPoint } from "@magista/shared";
import { type Application, Container, type FederatedPointerEvent } from "pixi.js";

import { ARENA_EMPTY_BOUNDS } from "@/modules/arena/arena.constants";

import {
  ARENA_CAMERA_SAVE_DELAY_MS,
  ARENA_CAMERA_STORAGE_PREFIX,
  ARENA_CULL_MARGIN_PX,
} from "../../arenaRenderer.constants";
import type {
  ArenaSceneKind,
  IArenaCamera,
  IArenaRendererOptions,
  IArenaRenderToken,
} from "../../arenaRenderer.types";
import {
  fitCamera,
  parseStoredCamera,
  screenToWorld,
  tokenExtents,
} from "../../arenaRenderer.utils";
import type {
  IArenaBoardListeners,
  ITokenView,
  ICameraTween,
  IDragState,
  IResizeState,
} from "./arenaBoard.types";

/**
 * What every part of the Arena board shares: the layers, the tokens on them, the camera (kept per scene on this
 * device) and the next frame. It only asks for a frame when something changes, so an idle board costs no GPU time.
 */
export class ArenaBoard {
  readonly world = new Container();
  readonly mapLayer = new Container();
  readonly tokenLayer = new Container();
  readonly tokens = new Map<string, ITokenView>();
  camera: IArenaCamera = { x: 0, y: 0, scale: 1 };
  bounds: IArenaBounds = ARENA_EMPTY_BOUNDS;
  sceneId: string | null = null;
  readonly uiLayer = new Container();
  insetRight = 0;
  insetLeft = 0;
  resize: IResizeState | null = null;
  selection = new Set<string>();
  drag: IDragState | null = null;
  frame = 0;
  private saveTimer = 0;
  loadingMap = false;
  destroyed = false;
  effectSeed = 1;
  /** A frame was asked from outside the loop (input, data): draw it at once, even while only the aura moves. */
  urgent = true;
  sceneKind: ArenaSceneKind | null = null;
  /** Tokens set while the clouds close over the old map; they show once the new map is under the clouds. */
  heldTokens: IArenaRenderToken[] | null = null;
  cameraTween: ICameraTween | null = null;
  private wakeTimer = 0;

  constructor(
    readonly app: Application,
    readonly host: HTMLElement,
    readonly options: IArenaRendererOptions,
    private readonly listeners: IArenaBoardListeners,
  ) {
    this.world.addChild(this.mapLayer, this.tokenLayer);
    app.stage.addChild(this.world, this.uiLayer);
  }

  applyCamera(userMove = true): void {
    if (userMove) this.cameraTween = null;
    this.world.scale.set(this.camera.scale);
    this.world.position.set(this.camera.x, this.camera.y);
    this.listeners.onCameraMove();
    this.scheduleCameraSave();
    this.invalidate();
  }

  /** Where the party token is on the screen now, when it is on the board. */
  partyOnScreen(): IArenaPoint | null {
    const party = this.sceneKind === "world" ? this.tokens.get(WORLD_PARTY_ID) : undefined;
    if (!party) return null;
    return {
      x: party.display.x * this.camera.scale + this.camera.x,
      y: party.display.y * this.camera.scale + this.camera.y,
    };
  }

  isOnScreen(view: ITokenView): boolean {
    const { scale, x, y } = this.camera;
    const radius = (view.data.size / 2) * scale;
    const sx = view.display.x * scale + x;
    const sy = view.display.y * scale + y;
    const { width, height } = this.viewport();
    return sx + radius > 0 && sy + radius > 0 && sx - radius < width && sy - radius < height;
  }

  /** Whether a token, its bars and its name may show in the view. */
  isNearScreen(view: ITokenView): boolean {
    const { scale, x, y } = this.camera;
    const { halfWidth, halfHeight } = this.extentsOf(view);
    const reachX = halfWidth * scale + ARENA_CULL_MARGIN_PX;
    const reachY = halfHeight * scale + ARENA_CULL_MARGIN_PX;
    const sx = view.display.x * scale + x;
    const sy = view.display.y * scale + y;
    const { width, height } = this.viewport();
    return sx + reachX > 0 && sy + reachY > 0 && sx - reachX < width && sy - reachY < height;
  }

  fittedCamera(): IArenaCamera {
    return fitCamera(
      this.bounds,
      this.viewport(),
      this.options.insetTop,
      this.options.insetBottom,
      this.insetRight,
      this.insetLeft,
    );
  }

  insets() {
    return { top: this.options.insetTop, left: this.insetLeft, right: this.insetRight };
  }

  viewport() {
    return { width: this.app.screen.width, height: this.app.screen.height };
  }

  invalidate = (): void => {
    this.urgent = true;
    this.schedule();
  };

  schedule(): void {
    if (this.destroyed || this.frame) return;
    this.frame = requestAnimationFrame(this.listeners.onFrame);
  }

  /** Draws again in `ms` (the light mode's party token steps its color without a running loop). */
  wakeIn(ms: number): void {
    window.clearTimeout(this.wakeTimer);
    this.wakeTimer = window.setTimeout(this.invalidate, Math.max(ms, 16));
  }

  private storageKey(): string | null {
    return this.sceneId ? `${ARENA_CAMERA_STORAGE_PREFIX}${this.sceneId}` : null;
  }

  storedCamera(): IArenaCamera | null {
    const key = this.storageKey();
    if (!key) return null;
    try {
      return parseStoredCamera(window.localStorage.getItem(key));
    } catch {
      return null;
    }
  }

  private scheduleCameraSave(): void {
    window.clearTimeout(this.saveTimer);
    if (this.loadingMap || this.cameraTween) return;
    this.saveTimer = window.setTimeout(() => this.saveCamera(), ARENA_CAMERA_SAVE_DELAY_MS);
  }

  /**
   * Saves the camera of the scene on screen. Never while a map loads or the camera flies: the camera then still
   * frames the previous map while `sceneId` already names the next one (it is saved once the flight lands).
   */
  private saveCamera(): void {
    if (this.loadingMap || this.cameraTween) return;
    const key = this.storageKey();
    if (!key) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(this.camera));
    } catch {
      return;
    }
  }

  extentsOf(view: ITokenView): { halfWidth: number; halfHeight: number } {
    return tokenExtents(view.data.size, view.data.style, view.aspect);
  }

  worldPoint(event: FederatedPointerEvent): IArenaPoint {
    return screenToWorld(this.camera, { x: event.global.x, y: event.global.y });
  }

  /** Stops asking for frames and keeps the camera of the scene; the first step of taking the board down. */
  stop(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frame);
    window.clearTimeout(this.saveTimer);
    window.clearTimeout(this.wakeTimer);
    this.saveCamera();
  }
}
