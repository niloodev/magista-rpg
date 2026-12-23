import { Graphics, Sprite, type Texture } from "pixi.js";

import { ARENA_EMPTY_BOUNDS } from "@/modules/arena/arena.constants";

import {
  ARENA_COLORS,
  ARENA_MAP_LITE_TEXTURE,
  ARENA_WORLD_LITE_TEXTURE,
} from "../../arenaRenderer.constants";
import type { IArenaRenderScene, ILoadedTexture } from "../../arenaRenderer.types";
import { clampZoom, screenToWorld, visibleCenterPoint } from "../../arenaRenderer.utils";
import type { ArenaBoard } from "../arenaBoard";
import type { ArenaFogLayer } from "../arenaFogLayer";
import type { ArenaPassages } from "../arenaPassages";
import { loadTexture, loadStaticTexture, destroyTexture } from "../arenaTextures";
import type { ArenaTokenViews } from "../arenaTokenViews";

/**
 * The map of the scene: loads its image, switches scenes and fits the board to its size.
 */
export class ArenaMapLayer {
  private mapUrl: string | null | undefined = undefined;
  scene: IArenaRenderScene | null = null;
  private mapTexture: Texture | null = null;
  private sceneVersion = 0;
  /** The world map texture, kept while the renderer lives (switching back to the world map uploads nothing). */
  private worldTexture: Promise<ILoadedTexture<Texture> | null> | null = null;
  private worldLoaded: ILoadedTexture<Texture> | null = null;

  constructor(
    private readonly board: ArenaBoard,
    private readonly fog: ArenaFogLayer,
    private readonly views: ArenaTokenViews,
    private readonly passages: ArenaPassages,
    private readonly maxTextureSize: number,
  ) {}

  setScene = async (scene: IArenaRenderScene | null): Promise<void> => {
    const sceneChanged = (scene?.id ?? null) !== this.board.sceneId;
    const mapUrl = scene?.mapUrl ?? null;
    if (!sceneChanged && mapUrl === this.mapUrl) {
      if (!scene) return;
      if (this.board.loadingMap) this.scene = scene;
      else this.resizeBoard(scene);
      return;
    }
    const version = ++this.sceneVersion;
    const passage = sceneChanged ? this.passages.passageTo(scene?.kind ?? null) : null;
    if (passage === "fly") this.passages.takeOff(this.board.sceneKind === "world" ? "in" : "out");
    if (passage === "regather") this.passages.regather();
    if (passage === "land" && !this.passages.transition) this.passages.coverForLanding();
    this.scene = scene;
    this.board.loadingMap = true;
    this.board.sceneId = scene?.id ?? null;
    this.mapUrl = mapUrl;
    let loaded: ILoadedTexture<Texture> | null = null;
    if (mapUrl) {
      loaded =
        scene?.kind === "world"
          ? await this.loadWorldTexture(mapUrl)
          : await loadTexture(mapUrl, this.mapTextureSize).catch(() => null);
      if (this.board.destroyed || version !== this.sceneVersion) {
        if (loaded && !this.isWorldTexture(loaded.texture)) destroyTexture(loaded.texture);
        return;
      }
      if (!loaded) this.mapUrl = undefined;
    }
    if (this.passages.transition) {
      await this.passages.transition.whenCovered();
      if (this.board.destroyed || version !== this.sceneVersion) {
        if (loaded && !this.isWorldTexture(loaded.texture)) destroyTexture(loaded.texture);
        return;
      }
    }
    this.board.loadingMap = false;
    const current = this.scene;
    this.board.options.callbacks.onMapError(Boolean(mapUrl) && !loaded);
    this.board.mapLayer.removeChildren().forEach((child) => child.destroy());
    if (this.mapTexture && !this.isWorldTexture(this.mapTexture)) destroyTexture(this.mapTexture);
    this.mapTexture = loaded?.texture ?? null;
    this.board.bounds = current
      ? { width: current.width, height: current.height }
      : ARENA_EMPTY_BOUNDS;
    this.board.mapLayer.addChild(loaded ? new Sprite(loaded.texture) : new Graphics());
    this.board.sceneKind = current?.kind ?? null;
    this.fog.syncClouds();
    this.drawBoard();
    const held = this.board.heldTokens;
    this.board.heldTokens = null;
    if (held) this.views.setTokens(held);
    if (sceneChanged) this.board.camera = this.board.storedCamera() ?? this.board.fittedCamera();
    if (this.passages.transition) this.passages.land();
    this.board.applyCamera(false);
    this.board.options.callbacks.onSceneReady(this.board.bounds);
  };

  /**
   * The world map texture: decoded once from the downloaded bytes and sent to the GPU right away (with its
   * mipmaps), so the frame where it first shows does not stall the flight through the clouds.
   */
  loadWorldTexture(url: string): Promise<ILoadedTexture<Texture> | null> {
    const maxSize = this.board.options.lite ? ARENA_WORLD_LITE_TEXTURE : this.maxTextureSize;
    this.worldTexture ??= loadStaticTexture(url, maxSize)
      .then((loaded) => {
        if (this.board.destroyed) {
          destroyTexture(loaded.texture);
          return null;
        }
        const system: unknown = this.board.app.renderer.texture;
        if (system && typeof system === "object" && "initSource" in system) {
          (system as { initSource: (source: unknown) => void }).initSource(loaded.texture.source);
        }
        this.worldLoaded = loaded;
        return loaded;
      })
      .catch(() => {
        this.worldTexture = null;
        return null;
      });
    return this.worldTexture;
  }

  /** Largest side of a scene map texture: smaller in the light mode, whose machines have little video memory. */
  private get mapTextureSize(): number {
    return this.board.options.lite
      ? Math.min(this.maxTextureSize, ARENA_MAP_LITE_TEXTURE)
      : this.maxTextureSize;
  }

  private isWorldTexture(texture: Texture): boolean {
    return this.worldLoaded?.texture === texture;
  }

  /**
   * Applies a new board size to the scene on screen: the map stretches to it and the camera zoom compensates,
   * so the map stays where it was on screen and only the tokens change size against it. When the zoom limits cut
   * that compensation, the same spot of the map stays at the center of the view.
   */
  private resizeBoard(scene: IArenaRenderScene): void {
    const previous = this.board.bounds;
    if (previous.width === scene.width && previous.height === scene.height) return;
    this.scene = scene;
    this.board.bounds = { width: scene.width, height: scene.height };
    this.drawBoard();
    if (previous.width > 0 && previous.height > 0) {
      const center = visibleCenterPoint(this.board.viewport(), this.board.insets());
      const before = screenToWorld(this.board.camera, center);
      const scale = clampZoom((this.board.camera.scale * previous.width) / scene.width);
      const world = {
        x: (before.x / previous.width) * scene.width,
        y: (before.y / previous.height) * scene.height,
      };
      this.board.camera = { scale, x: center.x - world.x * scale, y: center.y - world.y * scale };
    }
    this.board.applyCamera();
    this.board.options.callbacks.onSceneReady(this.board.bounds);
  }

  /** Stretches the map image (or draws the empty ground) over the whole board. */
  private drawBoard(): void {
    const ground = this.board.mapLayer.children[0];
    const { width, height } = this.board.bounds;
    if (ground instanceof Sprite) {
      ground.width = width;
      ground.height = height;
    } else if (ground instanceof Graphics) {
      ground
        .clear()
        .rect(0, 0, width, height)
        .fill({ color: ARENA_COLORS.void800 })
        .stroke({ width: 4, color: ARENA_COLORS.ruby500, alpha: 0.25 });
    }
    this.board.invalidate();
  }

  retryMap = (): void => {
    this.mapUrl = undefined;
    void this.setScene(this.scene);
  };

  destroy(): void {
    destroyTexture(this.mapTexture);
    if (this.worldLoaded && this.worldLoaded.texture !== this.mapTexture) {
      destroyTexture(this.worldLoaded.texture);
    }
    this.worldLoaded = null;
  }
}
