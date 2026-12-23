import type { IArenaEffect, IArenaPoint } from "@magista/shared";
import { Application } from "pixi.js";

import {
  ARENA_COLORS,
  ARENA_LITE_FRAME_MS,
  ARENA_TURN_FRAME_MS,
  ARENA_MAP_TEXTURE_MAX,
  ARENA_AMBIENT_FRAME_MS,
} from "./arenaRenderer.constants";
import type {
  IArenaWorldBrush,
  IArenaRenderer,
  IArenaRendererOptions,
  IArenaRenderScene,
  IArenaRenderToken,
} from "./arenaRenderer.types";
import {
  centerCamera,
  isInVisibleArea,
  screenToWorld,
  visibleCenterPoint,
  zoomAt,
} from "./arenaRenderer.utils";
import {
  ArenaBoard,
  ArenaFogLayer,
  ArenaFxStage,
  ArenaInput,
  ArenaMapLayer,
  ArenaPassages,
  ArenaPortraits,
  ArenaSelectionFrame,
  ArenaTokenPainter,
  ArenaTokenViews,
  ArenaWarmUp,
} from "./parts";

/**
 * The Arena board drawn with PixiJS: map, tokens, camera (pan, zoom, pinch) and token dragging. This class puts the
 * parts together, draws the frames and answers the page; what each part does lives in `parts/`.
 * It only redraws when something changes or animates, so an idle board costs no GPU time; the light mode
 * (performance mode) also renders at native resolution without antialias and caps animation at ~30 fps.
 */
export class ArenaRenderer implements IArenaRenderer {
  private readonly board: ArenaBoard;
  private readonly fx: ArenaFxStage;
  private readonly fog: ArenaFogLayer;
  private readonly images: ArenaPortraits;
  private readonly views: ArenaTokenViews;
  private readonly passages: ArenaPassages;
  private readonly map: ArenaMapLayer;
  private readonly selectionFrame: ArenaSelectionFrame;
  private readonly input: ArenaInput;
  private readonly warm: ArenaWarmUp;
  private readonly observer: ResizeObserver;
  private lastFrame = 0;
  /** Only the turn aura moved in the last frame, so the loop may run at a calmer pace. */
  private calmAura = false;
  /** Only ambient things (clouds, the party colors) moved in the last frame. */
  private calmAmbient = false;

  private constructor(
    app: Application,
    host: HTMLElement,
    options: IArenaRendererOptions,
    maxTextureSize: number,
  ) {
    const board = new ArenaBoard(app, host, options, {
      onFrame: this.tick,
      onCameraMove: () => {
        this.fog.fitClouds();
        this.fog.drawBrushCursor();
      },
    });
    this.board = board;
    this.fx = new ArenaFxStage(board);
    this.fog = new ArenaFogLayer(board);
    const painter = new ArenaTokenPainter(board, this.fx, this.fog);
    this.images = new ArenaPortraits(board, painter);
    this.views = new ArenaTokenViews(board, this.fx, painter, this.images, (tokenId, event) =>
      this.input.onTokenDown(tokenId, event),
    );
    this.passages = new ArenaPassages(board);
    this.map = new ArenaMapLayer(board, this.fog, this.views, this.passages, maxTextureSize);
    this.selectionFrame = new ArenaSelectionFrame(board);
    this.input = new ArenaInput(board, this.fog, painter, this.views, this.selectionFrame);
    board.uiLayer.addChild(
      this.selectionFrame.outline,
      this.input.marqueeBox,
      this.fog.brushCursor,
      ...this.selectionFrame.handles,
    );
    this.warm = new ArenaWarmUp(board, this.fx, this.map);
    this.observer = new ResizeObserver(this.onResize);
    this.observer.observe(host);
  }

  /**
   * Creates the WebGL board inside `host` (throws when WebGL is not available).
   */
  static async create(host: HTMLElement, options: IArenaRendererOptions): Promise<ArenaRenderer> {
    const app = new Application();
    const initOptions = {
      width: Math.max(host.clientWidth, 1),
      height: Math.max(host.clientHeight, 1),
      background: ARENA_COLORS.void900,
      antialias: !options.lite,
      resolution: options.lite ? 1 : Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      autoStart: false,
      sharedTicker: false,
      preference: "webgl" as const,
      ...(options.lite ? { powerPreference: "low-power" as const } : {}),
    };
    try {
      await app.init(initOptions);
    } catch (error) {
      app.destroy();
      throw error;
    }
    app.ticker.stop();
    const canvas = app.canvas;
    canvas.style.display = "block";
    canvas.style.touchAction = "none";
    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);
    const gl = "gl" in app.renderer ? (app.renderer.gl as WebGLRenderingContext) : null;
    const gpuMax = gl ? (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) : ARENA_MAP_TEXTURE_MAX;
    const maxTexture = Math.min(gpuMax, ARENA_MAP_TEXTURE_MAX);
    return new ArenaRenderer(app, host, options, maxTexture);
  }

  setScene = (scene: IArenaRenderScene | null): Promise<void> => this.map.setScene(scene);

  setTokens = (list: IArenaRenderToken[]): void => this.views.setTokens(list);

  setTurnToken = (tokenId: string | null): void => this.views.setTurnToken(tokenId);

  setSelection = (tokenIds: string[]): void => this.views.setSelection(tokenIds);

  setResizable = (resizable: boolean): void => this.selectionFrame.setResizable(resizable);

  setPassages = (enabled: boolean): void => this.passages.setPassages(enabled);

  setWorldFog = (fog: Uint8Array | null, alpha: number): void => this.fog.setWorldFog(fog, alpha);

  setBrush = (brush: IArenaWorldBrush | null): void => this.fog.setBrush(brush);

  playEffects = (effects: IArenaEffect[]): void => this.fx.playEffects(effects);

  warmEffects = (onProgress: (ratio: number) => void): Promise<void> =>
    this.warm.warmEffects(onProgress);

  retryMap = (): void => this.map.retryMap();

  setSideInsets = (left: number, right: number): void => {
    this.board.insetLeft = left;
    this.board.insetRight = right;
  };

  zoomBy = (factor: number): void => {
    this.board.cameraTween = null;
    const viewport = this.board.viewport();
    this.board.camera = zoomAt(this.board.camera, factor, {
      x: viewport.width / 2,
      y: viewport.height / 2,
    });
    this.board.applyCamera();
  };

  fitToMap = (): void => {
    this.board.cameraTween = null;
    this.board.camera = this.board.fittedCamera();
    this.board.applyCamera();
  };

  centerOn = (tokenId: string): void => {
    const view = this.board.tokens.get(tokenId);
    if (!view) return;
    this.board.cameraTween = null;
    this.board.camera = centerCamera(
      this.board.camera,
      view.target,
      this.board.viewport(),
      this.board.options.insetTop,
      this.board.insetRight,
      this.board.insetLeft,
    );
    this.board.applyCamera();
  };

  clientToWorld = (clientX: number, clientY: number): IArenaPoint | null => {
    const rect = this.board.app.canvas.getBoundingClientRect();
    const point = { x: clientX - rect.left, y: clientY - rect.top };
    if (!this.map.scene || !isInVisibleArea(point, this.board.viewport(), this.board.insets()))
      return null;
    if (document.elementFromPoint(clientX, clientY) !== this.board.app.canvas) return null;
    return screenToWorld(this.board.camera, point);
  };

  zoom = (): number => this.board.camera.scale;

  pointerWorld = (): IArenaPoint | null =>
    this.input.lastClient
      ? this.clientToWorld(this.input.lastClient.x, this.input.lastClient.y)
      : null;

  visibleCenter = (): IArenaPoint =>
    screenToWorld(
      this.board.camera,
      visibleCenterPoint(this.board.viewport(), this.board.insets()),
    );

  destroy = (): void => {
    const { app, uiLayer, world } = this.board;
    this.board.stop();
    this.warm.destroy();
    this.observer.disconnect();
    this.input.destroy();
    this.views.destroy();
    this.fog.destroy();
    this.passages.destroy();
    this.fx.clearFading();
    app.stage.removeChildren();
    uiLayer.destroy({ children: true });
    world.destroy({ children: true });
    this.map.destroy();
    this.fx.destroy();
    this.images.destroy();
    app.destroy({ removeView: true });
  };

  /**
   * One frame. The light mode caps every frame at ~30 fps; otherwise, while only the turn aura moves (a slow bob
   * and a calm ring), the loop also runs at ~30 fps, and anything else (input, data, effects) draws at once.
   */
  private tick = (now: number): void => {
    this.board.frame = 0;
    const pace = this.board.options.lite
      ? ARENA_LITE_FRAME_MS
      : this.board.urgent
        ? 0
        : this.calmAura
          ? ARENA_TURN_FRAME_MS
          : this.calmAmbient
            ? ARENA_AMBIENT_FRAME_MS
            : 0;
    if (pace > 0 && now - this.lastFrame < pace) {
      this.board.schedule();
      return;
    }
    this.board.urgent = false;
    this.lastFrame = now;
    const passing = this.passages.stepPassage(now);
    const { animating, aura, ambient: partyAmbient } = this.views.stepTokens(now);
    const rippling = this.fx.shockwaves?.step(now) ?? false;
    const clouds = this.fog.clouds?.step(now).animating ?? false;
    this.selectionFrame.drawSelectionFrame();
    this.board.app.render();
    const busy = animating || rippling || passing;
    const ambient = clouds || partyAmbient;
    this.calmAura = aura && !busy && !ambient;
    this.calmAmbient = ambient && !busy;
    if (busy || aura || ambient) this.board.schedule();
  };

  private onResize = (): void => {
    const width = Math.max(this.board.host.clientWidth, 1);
    const height = Math.max(this.board.host.clientHeight, 1);
    if (width === this.board.app.screen.width && height === this.board.app.screen.height) return;
    this.board.app.renderer.resize(width, height);
    this.fog.fitClouds();
    this.board.invalidate();
  };
}
