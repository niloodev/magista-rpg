import { Container, type FederatedPointerEvent, Graphics, Text } from "pixi.js";

import { ArenaStatusBars } from "@/modules/arena/services/arenaStatusBars";
import { EFFECT_FLOAT_QUIET_MS } from "@/modules/arena/services/arenaTokenEffects";
import { ArenaTurnAura } from "@/modules/arena/services/arenaTurnAura";

import {
  ARENA_COLORS,
  ARENA_FLOAT_SHADOW,
  ARENA_SETTLE_DISTANCE,
  ARENA_TOKEN_LERP,
} from "../../arenaRenderer.constants";
import type { IArenaRenderToken } from "../../arenaRenderer.types";
import { approach } from "../../arenaRenderer.utils";
import type { ITokenView, ArenaBoard } from "../arenaBoard";
import type { ArenaFxStage } from "../arenaFxStage";
import type { ArenaPortraits } from "../arenaPortraits";
import type { ArenaTokenPainter } from "../arenaTokenPainter";

/**
 * The tokens on the board: follows the list of the scene, moves each one to its place and steps its animations.
 */
export class ArenaTokenViews {
  private turnTokenId: string | null = null;

  constructor(
    private readonly board: ArenaBoard,
    private readonly fx: ArenaFxStage,
    private readonly painter: ArenaTokenPainter,
    private readonly images: ArenaPortraits,
    private readonly onTokenDown: (tokenId: string, event: FederatedPointerEvent) => void,
  ) {}

  setTokens = (list: IArenaRenderToken[]): void => {
    if (this.board.heldTokens) {
      this.board.heldTokens = list;
      return;
    }
    const seen = new Set<string>();
    for (const data of list) {
      seen.add(data.id);
      const existing = this.board.tokens.get(data.id);
      const view = existing ?? this.createToken(data);
      const portraitChanged =
        existing !== undefined &&
        (existing.data.imageUrl !== data.imageUrl || existing.data.style !== data.style);
      const resizing = this.board.resize?.sizes.has(data.id) ?? false;
      const statusChanged = !existing || existing.data.status !== data.status;
      view.data = resizing ? { ...data, size: view.data.size } : data;
      if (statusChanged && performance.now() < view.holdStatusUntil) {
        view.pendingStatus = data.status;
      } else if (statusChanged) {
        const now = performance.now();
        view.pendingStatus = undefined;
        view.bars.setStatus(
          data.status,
          {
            animate: existing !== undefined,
            float: now - view.lastEffectAt > EFFECT_FLOAT_QUIET_MS,
          },
          now,
        );
      }
      if (portraitChanged) this.images.resetPortrait(view);
      if (!this.board.drag?.offsets.has(data.id)) view.target = { x: data.x, y: data.y };
      if (!existing) view.display = { ...view.target };
      if (!existing && data.id === this.turnTokenId) this.attachAura(view);
      this.painter.drawToken(view);
      if (!existing) this.board.tokenLayer.addChild(view.container);
    }
    list.forEach((data, index) => {
      const view = this.board.tokens.get(data.id);
      if (view && this.board.tokenLayer.getChildAt(index) !== view.container)
        this.board.tokenLayer.setChildIndex(view.container, index);
    });
    for (const [id, view] of this.board.tokens) {
      if (seen.has(id)) continue;
      for (const effect of view.effects) effect.destroy();
      this.fx.fading = this.fx.fading.filter(({ effect }) => {
        if (effect.container.parent !== view.container) return true;
        effect.destroy();
        return false;
      });
      view.aura?.destroy();
      view.party?.destroy();
      view.bars.destroy();
      view.container.destroy({ children: true });
      this.board.tokens.delete(id);
      this.board.drag?.offsets.delete(id);
    }
    this.images.prunePortraits();
    for (const id of this.board.drag?.offsets.keys() ?? []) {
      const dragged = this.board.tokens.get(id);
      if (dragged) this.board.tokenLayer.addChild(dragged.container);
    }
    this.board.invalidate();
  };

  setTurnToken = (tokenId: string | null): void => {
    if (tokenId === this.turnTokenId) return;
    const now = performance.now();
    const previous = this.turnTokenId ? this.board.tokens.get(this.turnTokenId) : undefined;
    previous?.aura?.leave(now);
    this.turnTokenId = tokenId;
    const view = tokenId ? this.board.tokens.get(tokenId) : undefined;
    if (view) {
      if (view.aura?.leaving) this.detachAura(view);
      if (!view.aura) this.attachAura(view);
    }
    this.board.invalidate();
  };

  private attachAura(view: ITokenView): void {
    const aura = new ArenaTurnAura({
      host: this.fx.fxHost(),
      lite: this.board.options.lite,
      seed: this.board.effectSeed++,
    });
    view.aura = aura;
    view.container.addChildAt(aura.ground, 0);
    view.container.addChildAt(aura.back, 1);
    aura.layout({ size: view.data.size, style: view.data.style, ...this.board.extentsOf(view) });
  }

  private detachAura(view: ITokenView): void {
    view.aura?.destroy();
    view.aura = null;
    view.shadow.position.set(0, 0);
    view.shadow.scale.set(1);
    view.shadow.alpha = 1;
  }

  setSelection = (tokenIds: string[]): void => {
    const next = new Set(tokenIds);
    if (
      next.size === this.board.selection.size &&
      tokenIds.every((id) => this.board.selection.has(id))
    )
      return;
    this.applySelection(next);
  };

  applySelection(next: Set<string>): void {
    this.board.selection = next;
    for (const view of this.board.tokens.values()) this.painter.drawToken(view);
    this.board.invalidate();
  }

  stepTokens(now: number): { animating: boolean; aura: boolean; ambient: boolean } {
    let animating = false;
    let auraMoving = false;
    let ambient = false;
    const factor = this.board.options.lite ? 1 : ARENA_TOKEN_LERP;
    for (const view of this.board.tokens.values()) {
      const { display, target } = view;
      if (display.x !== target.x || display.y !== target.y) {
        display.x = approach(display.x, target.x, factor, ARENA_SETTLE_DISTANCE);
        display.y = approach(display.y, target.y, factor, ARENA_SETTLE_DISTANCE);
        animating ||= display.x !== target.x || display.y !== target.y;
      }
      if (view.pendingStatus !== undefined && now >= view.holdStatusUntil) {
        view.bars.setStatus(view.pendingStatus, { animate: true, float: false }, now);
        view.pendingStatus = undefined;
      }
      this.fitToken(view, now);
      animating = view.bars.step(now) || animating;
      let dx = 0;
      let dy = 0;
      let scaleX = 1;
      let scaleY = 1;
      if (view.effects.length > 0) {
        view.effects = view.effects.filter((effect) => {
          const { done, frame } = effect.step(now, this.board.camera.scale, view.bars.height);
          if (done) {
            this.fx.fading.push({ effect, start: now });
            return false;
          }
          dx += frame.dx;
          dy += frame.dy;
          scaleX *= frame.scaleX;
          scaleY *= frame.scaleY;
          return true;
        });
        animating ||= view.effects.length > 0;
      }
      if (view.aura && !this.board.isOnScreen(view)) {
        if (view.aura.leaving) this.detachAura(view);
      } else if (view.aura) {
        const frame = view.aura.step(now);
        if (frame.done) this.detachAura(view);
        else {
          this.floatToken(view, frame.lift);
          dy -= frame.lift;
          auraMoving ||= frame.animating;
        }
      }
      if (view.party) {
        const frame = view.party.step(now);
        ambient ||= frame.animating;
        if (frame.wakeInMs !== null) this.board.wakeIn(frame.wakeInMs);
      }
      view.container.position.set(display.x + dx, display.y + dy);
      view.container.scale.set(scaleX * view.screenScale, scaleY * view.screenScale);
      if (view.effects.length > 0 || view.container.filters?.length)
        this.fx.applyTokenFilters(view);
    }
    return { animating: this.fx.fadeEnded(now) || animating, aura: auraMoving, ambient };
  }

  /**
   * Keeps the ground pieces of a floating token on the floor while the token rises: its turn ring and its shadow
   * (smaller and fainter the higher it floats).
   */
  private floatToken(view: ITokenView, lift: number): void {
    if (view.aura) view.aura.ground.y = lift;
    const rise = view.data.size > 0 ? lift / view.data.size : 0;
    view.shadow.position.set(0, lift);
    view.shadow.scale.set(Math.max(1 - rise * ARENA_FLOAT_SHADOW.shrink, 0.5));
    view.shadow.alpha = Math.max(1 - rise * ARENA_FLOAT_SHADOW.fade, 0.3);
  }

  /**
   * Shows only the tokens near the view and sizes their label and bars for the zoom, once per frame however many
   * wheel events came. The others are sized when they come into view. A token with an animation always shows, since it
   * may reach far from the token.
   */
  private fitToken(view: ITokenView, now: number): void {
    if (view.data.party) this.painter.fitPartyScreen(view);
    const animated =
      view.effects.length > 0 ||
      view.aura !== null ||
      this.fx.fading.some(({ effect }) => effect.container.parent === view.container);
    const near = view.data.party || this.board.isNearScreen(view);
    view.container.visible = near || animated;
    if (!near) return;
    const { scale } = this.board.camera;
    if (view.data.party || view.fittedScale !== scale) this.painter.scaleLabel(view);
    if (this.board.cameraTween === null)
      view.bars.layout(view.data.size, scale, now, this.board.extentsOf(view).halfHeight);
  }

  private createToken(data: IArenaRenderToken): ITokenView {
    const container = new Container();
    const shadow = new Graphics();
    const base = new Graphics();
    const ring = new Graphics();
    const label = new Text({
      text: data.name,
      style: {
        fontFamily: this.board.options.fontFamily,
        fontSize: 18,
        fill: ARENA_COLORS.label,
        stroke: { color: ARENA_COLORS.black, width: 4, join: "round" },
        align: "center",
      },
    });
    label.anchor.set(0.5, 0);
    const bars = new ArenaStatusBars({
      fontFamily: this.board.options.fontFamily,
      lite: this.board.options.lite,
    });
    container.addChild(shadow, base, ring, label, bars.container);
    container.eventMode = "static";
    container.on("pointerdown", (event: FederatedPointerEvent) => this.onTokenDown(data.id, event));
    container.on("pointerover", () => this.setHovered(data.id, true));
    container.on("pointerout", () => this.setHovered(data.id, false));
    const view: ITokenView = {
      data,
      container,
      shadow,
      base,
      ring,
      label,
      portrait: null,
      aspect: null,
      initial: null,
      display: { x: data.x, y: data.y },
      target: { x: data.x, y: data.y },
      drawnKey: "",
      bars,
      effects: [],
      hovered: false,
      lastEffectAt: 0,
      pendingStatus: undefined,
      holdStatusUntil: 0,
      aura: null,
      party: null,
      screenScale: 1,
      fittedScale: 0,
    };
    this.board.tokens.set(data.id, view);
    void this.images.attachPortrait(view);
    return view;
  }

  private setHovered(tokenId: string, hovered: boolean): void {
    const view = this.board.tokens.get(tokenId);
    if (!view || view.hovered === hovered) return;
    view.hovered = hovered;
    view.bars.setExpanded(hovered || this.board.selection.has(tokenId), performance.now());
    this.board.invalidate();
  }

  /** Ends the animations of every token (the tokens themselves go with the board). */
  destroy(): void {
    for (const view of this.board.tokens.values()) {
      for (const effect of view.effects) effect.destroy();
      view.effects = [];
      view.aura?.destroy();
      view.aura = null;
      view.party?.destroy();
      view.party = null;
    }
  }
}
