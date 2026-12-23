import type { IArenaEffect } from "@magista/shared";

import {
  ArenaShockwaves,
  createAttackerEffect,
  createTargetEffect,
} from "@/modules/arena/services/arenaEffectPlayers";
import { ArenaFxScreen } from "@/modules/arena/services/arenaFxScreen";
import { ArenaFxTextures } from "@/modules/arena/services/arenaFxTextures";
import {
  EFFECT_LINGER_MS,
  EFFECT_MAX_PER_TOKEN,
  EFFECT_RICH_BUDGET,
  effectStyle,
  type IArenaEffectPlayer,
  type IArenaFxHost,
} from "@/modules/arena/services/arenaTokenEffects";

import { groupOffsets, unitDirection } from "../../arenaRenderer.utils";
import type { ITokenView, ArenaBoard } from "../arenaBoard";

/**
 * Plays damage and healing: the attacker's part, the target's part and what is left of them fading out.
 */
export class ArenaFxStage {
  fading: { effect: IArenaEffectPlayer; start: number }[] = [];
  private fxTextures: ArenaFxTextures | null = null;
  shockwaves: ArenaShockwaves | null = null;
  fxScreen: ArenaFxScreen | null = null;
  /** Real animations that arrived during the warm-up, played once it has cleaned up after itself. */
  heldEffects: IArenaEffect[][] | null = null;

  constructor(private readonly board: ArenaBoard) {}

  /**
   * Plays damage and healing on the tokens they hit. A blow to many tokens keeps the rich animation for the first
   * `EFFECT_RICH_BUDGET` tokens on screen; the others (and the ones off screen) get the light flash, so an area
   * attack does not stack dozens of particle systems and filters on the GPU.
   */
  playEffects = (effects: IArenaEffect[]): void => {
    if (this.heldEffects) {
      this.heldEffects.push(effects);
      return;
    }
    const now = performance.now();
    const delays = this.launchAttackers(effects);
    let budget = EFFECT_RICH_BUDGET;
    const targets = effects.flatMap(({ tokenId }) => this.board.tokens.get(tokenId) ?? []);
    for (const { tokenId, kind, resource, amount, attackerTokenId, effect: style } of effects) {
      const view = this.board.tokens.get(tokenId);
      if (!view) continue;
      const group =
        targets.length > 1
          ? groupOffsets(
              view.display,
              view.data.size / 2,
              targets.map((target) => target.display),
            )
          : null;
      const timing = attackerTokenId ? delays.get(attackerTokenId) : undefined;
      const hitMs = timing?.hitMs ?? 0;
      const delayMs = Math.max(hitMs - (timing?.leadMs ?? 0), 0);
      const attacker = attackerTokenId ? this.board.tokens.get(attackerTokenId) : undefined;
      const incoming = attacker ? unitDirection(attacker.display, view.display) : null;
      const rich = !this.board.options.lite && budget > 0 && this.board.isOnScreen(view);
      if (rich) budget -= 1;
      const effect = createTargetEffect(
        {
          kind,
          resource,
          amount,
          size: view.data.size,
          fontFamily: this.board.options.fontFamily,
          lite: !rich,
          seed: this.board.effectSeed++,
          delayMs,
          ...(style ? { style } : {}),
          ...(incoming ? { incoming } : {}),
          ...(group ? { group } : {}),
        },
        this.fxHost(),
      );
      this.attachEffect(view, effect);
      const impact = Math.max(hitMs, delayMs + (effect.impactMs ?? 0));
      view.lastEffectAt = now + impact;
      view.holdStatusUntil = now + impact;
    }
    this.board.invalidate();
  };

  private attachEffect(view: ITokenView, effect: IArenaEffectPlayer): void {
    view.effects.push(effect);
    view.container.addChild(effect.container);
    while (view.effects.length > EFFECT_MAX_PER_TOKEN) view.effects.shift()?.destroy();
  }

  /**
   * Plays each attacker's part toward its targets (their center when there are several): a blow to health makes
   * it fly and strike (on top of the other tokens), anything else makes it cast an orb in an arc. Returns, per
   * attacker, when the hit lands and how much earlier the target animation starts (its own wind-up). Nothing
   * plays in the light mode.
   */
  private launchAttackers(effects: IArenaEffect[]): Map<string, { hitMs: number; leadMs: number }> {
    const delays = new Map<string, { hitMs: number; leadMs: number }>();
    if (this.board.options.lite) return delays;
    const targetsOf = new Map<string, ITokenView[]>();
    const styleOf = new Map<string, ReturnType<typeof effectStyle>>();
    for (const { tokenId, attackerTokenId, kind, resource, effect } of effects) {
      const target = this.board.tokens.get(tokenId);
      if (!attackerTokenId || !target) continue;
      targetsOf.set(attackerTokenId, [...(targetsOf.get(attackerTokenId) ?? []), target]);
      styleOf.set(attackerTokenId, effectStyle(kind, resource, effect));
    }
    for (const [attackerId, targets] of targetsOf) {
      const attacker = this.board.tokens.get(attackerId);
      if (!attacker) continue;
      const center = {
        x: targets.reduce((sum, view) => sum + view.display.x, 0) / targets.length,
        y: targets.reduce((sum, view) => sum + view.display.y, 0) / targets.length,
      };
      const toward = { x: center.x - attacker.display.x, y: center.y - attacker.display.y };
      if (Math.hypot(toward.x, toward.y) < 1) continue;
      const play = createAttackerEffect(
        {
          style: styleOf.get(attackerId) ?? "strike",
          size: attacker.data.size,
          toward,
          targetRadius:
            targets.length === 1 ? (targets[0]?.data.size ?? 0) / 2 : attacker.data.size / 2,
          seed: this.board.effectSeed++,
        },
        this.fxHost(),
      );
      this.attachEffect(attacker, play.effect);
      if (play.flies) attacker.container.addChildAt(play.effect.container, 0);
      this.board.tokenLayer.addChild(attacker.container);
      delays.set(attackerId, { hitMs: play.hitMs, leadMs: play.leadMs ?? 0 });
    }
    return delays;
  }

  fxHost(): IArenaFxHost {
    this.fxTextures ??= new ArenaFxTextures();
    this.shockwaves ??= new ArenaShockwaves(this.board.app);
    this.fxScreen ??= new ArenaFxScreen(this.board.app, this.board.world, this.board.world);
    return {
      textures: this.fxTextures.frames,
      shockwave: this.shockwaves.add,
      screen: this.fxScreen,
    };
  }

  /** Puts on the token the filters its playing animations ask for (only when they change). */
  applyTokenFilters(view: ITokenView): void {
    const wanted = view.effects.flatMap((effect) => effect.tokenFilters ?? []);
    const current = view.container.filters ?? [];
    const same =
      wanted.length === current.length &&
      wanted.every((filter, index) => filter === current[index]);
    if (!same) view.container.filters = wanted.length > 0 ? wanted : null;
  }

  /**
   * What is left of the animations that ended fades out over `EFFECT_LINGER_MS` (a trace that dissipates instead of
   * vanishing), then is destroyed. True while something is still fading.
   */
  fadeEnded(now: number): boolean {
    if (this.fading.length === 0) return false;
    this.fading = this.fading.filter(({ effect, start }) => {
      const left = 1 - (now - start) / EFFECT_LINGER_MS;
      if (effect.container.destroyed) return false;
      if (left > 0) {
        effect.container.alpha = Math.min(effect.container.alpha, left);
        return true;
      }
      effect.destroy();
      return false;
    });
    return this.fading.length > 0;
  }

  /** Destroys what is still fading out. */
  clearFading(): void {
    for (const { effect } of this.fading) if (!effect.container.destroyed) effect.destroy();
    this.fading = [];
  }

  destroy(): void {
    this.shockwaves?.destroy();
    this.fxScreen?.destroy();
    this.fxTextures?.destroy();
  }
}
