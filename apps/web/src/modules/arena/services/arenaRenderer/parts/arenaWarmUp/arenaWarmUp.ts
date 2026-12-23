import { ARENA_EFFECT_STYLES, WORLD_MAP_BOARD, type ArenaEffectStyle } from "@magista/shared";
import { Container, RenderTexture } from "pixi.js";

import { WORLD_MAP_URL, WORLD_PARTY_COLORS } from "@/modules/arena/arena.constants";
import {
  createAttackerEffect,
  createTargetEffect,
} from "@/modules/arena/services/arenaEffectPlayers";
import { ArenaPartyToken } from "@/modules/arena/services/arenaPartyToken";
import type { IArenaFxHost } from "@/modules/arena/services/arenaTokenEffects";
import { ArenaWorldClouds } from "@/modules/arena/services/arenaWorldClouds";
import { ArenaWorldTransition } from "@/modules/arena/services/arenaWorldTransition";

import {
  ARENA_WARM_STEPS_MS,
  ARENA_WARM_TOKEN_SIZE,
  ARENA_WARM_UP_DELAY_MS,
} from "../../arenaRenderer.constants";
import { screenToWorld, visibleCenterPoint } from "../../arenaRenderer.utils";
import type { ArenaBoard } from "../arenaBoard";
import type { ArenaFxStage } from "../arenaFxStage";
import type { ArenaMapLayer } from "../arenaMapLayer";

/**
 * Gets the slow first draws out of the way while nobody is looking: the shaders of the clouds and the damage
 * animations, and the world map texture.
 */
export class ArenaWarmUp {
  private warmTimer = 0;
  private warmedWorld = false;
  private warmedEffects: Promise<void> | null = null;

  constructor(
    private readonly board: ArenaBoard,
    private readonly fx: ArenaFxStage,
    private readonly map: ArenaMapLayer,
  ) {
    this.warmTimer = window.setTimeout(this.warmUp, ARENA_WARM_UP_DELAY_MS);
  }

  /**
   * Gets the world map ready while the Arena is idle: compiles the shaders of the clouds, of the flight and of the
   * party token (drawing them once off screen; the compiled programs are cached) and decodes and uploads the world
   * map, so the first flight to the world map does not stall in the middle.
   */
  private warmUp = (): void => {
    window.clearTimeout(this.warmTimer);
    if (this.board.destroyed || this.warmedWorld) return;
    this.warmedWorld = true;
    const stage = new Container();
    const clouds = new ArenaWorldClouds({
      lite: this.board.options.lite,
      board: WORLD_MAP_BOARD,
      seed: 1,
    });
    clouds.fitView({ x: 0, y: 0, width: 8, height: 8 });
    const flight = new ArenaWorldTransition({
      seed: 1,
      lite: this.board.options.lite,
      flight: "out",
      size: () => ({ width: 8, height: 8 }),
    });
    flight.step(performance.now());
    const party = new ArenaPartyToken({
      host: this.fx.fxHost(),
      lite: this.board.options.lite,
      seed: 1,
      colors: WORLD_PARTY_COLORS,
    });
    party.layout(8, false);
    party.step(performance.now());
    stage.addChild(clouds.layer, flight.layer, party.back, party.body);
    const target = RenderTexture.create({ width: 8, height: 8, resolution: 1 });
    this.board.app.renderer.render({ container: stage, target });
    target.destroy(true);
    clouds.destroy();
    flight.destroy();
    party.destroy();
    stage.destroy();
    void this.map.loadWorldTexture(WORLD_MAP_URL);
  };

  /**
   * Plays every damage and healing animation once, on the target and on the attacker, out of sight (the loading
   * screen covers the board) and at a few points of its timeline, drawing each into a tiny texture: their shaders
   * compile, their textures and filters are created and the effect code is warm, so the first real blow of the
   * session does not stall. Prepares the world map too. Once per renderer; nothing to do in the light mode (it plays
   * no rich animation).
   */
  warmEffects = (onProgress: (ratio: number) => void): Promise<void> => {
    this.warmUp();
    if (this.board.options.lite || this.board.destroyed) {
      onProgress(1);
      return Promise.resolve();
    }
    this.warmedEffects ??= this.playWarmEffects(onProgress);
    return this.warmedEffects;
  };

  private async playWarmEffects(onProgress: (ratio: number) => void): Promise<void> {
    this.fx.heldEffects = [];
    try {
      await this.runWarmEffects(onProgress);
    } finally {
      const held = this.fx.heldEffects;
      this.fx.heldEffects = null;
      if (!this.board.destroyed) for (const effects of held) this.fx.playEffects(effects);
    }
  }

  private async runWarmEffects(onProgress: (ratio: number) => void): Promise<void> {
    const host = this.fx.fxHost();
    const target = RenderTexture.create({ width: 64, height: 64, resolution: 1 });
    const holder = new Container();
    const center = screenToWorld(
      this.board.camera,
      visibleCenterPoint(this.board.viewport(), this.board.insets()),
    );
    holder.position.set(center.x, center.y);
    this.board.world.addChild(holder);
    const parts = ARENA_EFFECT_STYLES.flatMap((style) => [
      { style, attacker: false },
      { style, attacker: true },
    ]);
    for (const [index, part] of parts.entries()) {
      if (this.board.destroyed) break;
      try {
        this.warmEffect(part.style, part.attacker, holder, target, host);
      } catch (error) {
        console.warn(`Aquecimento do efeito ${part.style} falhou:`, error);
      }
      onProgress((index + 1) / parts.length);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    target.destroy(true);
    if (!this.board.destroyed) {
      holder.destroy({ children: true });
      this.fx.fxScreen?.forget();
      this.fx.shockwaves?.destroy();
      this.fx.shockwaves = null;
      this.board.invalidate();
    }
  }

  private warmEffect(
    style: ArenaEffectStyle,
    attacker: boolean,
    holder: Container,
    target: RenderTexture,
    host: IArenaFxHost,
  ): void {
    const seed = this.board.effectSeed++;
    const effect = attacker
      ? createAttackerEffect(
          {
            style,
            size: ARENA_WARM_TOKEN_SIZE,
            toward: { x: ARENA_WARM_TOKEN_SIZE * 2, y: 0 },
            targetRadius: ARENA_WARM_TOKEN_SIZE / 2,
            seed,
          },
          host,
        ).effect
      : createTargetEffect(
          {
            kind: "damage",
            resource: "health",
            amount: 1,
            size: ARENA_WARM_TOKEN_SIZE,
            fontFamily: this.board.options.fontFamily,
            lite: false,
            seed,
            style,
          },
          host,
        );
    holder.addChild(effect.container);
    const start = performance.now();
    this.board.mapLayer.visible = false;
    this.board.tokenLayer.visible = false;
    try {
      for (const at of ARENA_WARM_STEPS_MS) {
        const { done } = effect.step(start + at, this.board.camera.scale, 0);
        this.board.app.renderer.render({ container: this.board.app.stage, target });
        if (done) break;
      }
    } finally {
      effect.destroy();
      this.board.mapLayer.visible = true;
      this.board.tokenLayer.visible = true;
    }
  }

  destroy(): void {
    window.clearTimeout(this.warmTimer);
  }
}
