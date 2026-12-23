import { Circle, Rectangle, Text } from "pixi.js";

import { WORLD_PARTY_COLORS } from "@/modules/arena/arena.constants";
import { ArenaPartyToken } from "@/modules/arena/services/arenaPartyToken";

import {
  ARENA_COLORS,
  ARENA_LABEL_GAP,
  ARENA_LABEL_MIN_SCREEN_PX,
  FIGURE_BRACKET_RATIO,
  ARENA_LABEL_FAINT_ALPHA,
  ARENA_PARTY_SCREEN,
} from "../../arenaRenderer.constants";
import { labelScale } from "../../arenaRenderer.utils";
import type { ITokenView, ArenaBoard } from "../arenaBoard";
import type { ArenaFogLayer } from "../arenaFogLayer";
import type { ArenaFxStage } from "../arenaFxStage";

/**
 * Draws a token: round portrait, isometric figure or party rune, its ring, its name and its bars.
 */
export class ArenaTokenPainter {
  constructor(
    private readonly board: ArenaBoard,
    private readonly fx: ArenaFxStage,
    private readonly fog: ArenaFogLayer,
  ) {}

  drawToken(view: ITokenView): void {
    const { data } = view;
    const selected = this.board.selection.has(data.id);
    const now = performance.now();
    const { halfWidth, halfHeight } = this.board.extentsOf(view);
    view.bars.layout(data.size, this.board.camera.scale, now, halfHeight);
    view.bars.setExpanded(selected || view.hovered, now);
    const key = [
      data.size,
      data.name,
      data.tone,
      data.hidden,
      data.style,
      data.label,
      selected,
      !!view.portrait,
      view.aspect,
    ].join("|");
    if (key === view.drawnKey) return;
    view.drawnKey = key;
    if (data.party) {
      this.drawParty(view, selected);
      return;
    }
    view.aura?.layout({ size: data.size, style: data.style, halfWidth, halfHeight });
    const ringColor = selected
      ? ARENA_COLORS.gold400
      : data.tone === "own"
        ? ARENA_COLORS.ruby500
        : ARENA_COLORS.teal400;
    if (data.style === "figure") this.drawFigure(view, selected);
    else this.drawPortrait(view, ringColor, selected);
    if (!view.portrait) {
      if (!view.initial) {
        view.initial = new Text({
          text: "",
          style: { fontFamily: this.board.options.fontFamily, fill: ARENA_COLORS.ruby400 },
        });
        view.initial.anchor.set(0.5);
        view.container.addChildAt(view.initial, view.container.getChildIndex(view.ring));
      }
      view.initial.text = data.name.charAt(0).toUpperCase();
      view.initial.style.fontSize = Math.round(data.size * 0.42);
    }
    view.label.text = data.name;
    view.label.style.fontSize = Math.round(Math.min(Math.max(data.size * 0.16, 14), 30));
    view.label.position.set(0, halfHeight + ARENA_LABEL_GAP);
    view.label.visible = data.label !== "hidden";
    view.label.alpha = data.label === "faint" ? ARENA_LABEL_FAINT_ALPHA : 1;
    this.scaleLabel(view);
    view.container.alpha = data.hidden ? 0.5 : 1;
    view.container.hitArea =
      data.style === "figure"
        ? new Rectangle(-halfWidth, -halfHeight, halfWidth * 2, halfHeight * 2)
        : new Circle(0, 0, data.size / 2);
    view.container.cursor = data.controllable ? "grab" : "pointer";
  }

  /** The party token: the cycling Othala rune instead of a portrait, with its name under it. */
  private drawParty(view: ITokenView, selected: boolean): void {
    const { data } = view;
    view.shadow
      .clear()
      .circle(0, data.size * 0.05, data.size / 2 + 2)
      .fill({ color: ARENA_COLORS.black, alpha: 0.45 });
    view.base.clear();
    view.ring.clear();
    view.initial?.destroy();
    view.initial = null;
    if (!view.party) {
      view.party = new ArenaPartyToken({
        host: this.fx.fxHost(),
        lite: this.board.options.lite,
        seed: this.board.effectSeed++,
        colors: WORLD_PARTY_COLORS,
      });
      view.container.addChildAt(view.party.back, 0);
      view.container.addChildAt(view.party.body, view.container.getChildIndex(view.ring));
    }
    view.party.layout(data.size, selected);
    this.fitPartyScreen(view);
    view.label.text = data.name;
    view.label.style.fontSize = 14;
    view.label.position.set(0, data.size / 2 + ARENA_LABEL_GAP / 2);
    view.label.visible = data.label !== "hidden";
    view.label.alpha = 1;
    this.scaleLabel(view);
    view.container.alpha = 1;
    view.container.hitArea = new Circle(0, 0, data.size / 2);
    view.container.cursor = this.fog.brush ? "crosshair" : data.controllable ? "grab" : "pointer";
  }

  private drawPortrait(view: ITokenView, ringColor: number, selected: boolean): void {
    const { data } = view;
    const radius = data.size / 2;
    const ringWidth = Math.max(3, data.size * 0.045);
    view.shadow
      .clear()
      .circle(0, data.size * 0.05, radius + 2)
      .fill({ color: ARENA_COLORS.black, alpha: 0.45 });
    view.base.clear().circle(0, 0, radius).fill({ color: ARENA_COLORS.void700 });
    view.ring.clear().circle(0, 0, radius).stroke({ width: ringWidth, color: ringColor });
    if (selected)
      view.ring
        .circle(0, 0, radius + ringWidth * 1.6)
        .stroke({ width: 2, color: ARENA_COLORS.gold400, alpha: 0.45 });
    if (view.portrait) {
      view.portrait.width = data.size;
      view.portrait.height = data.size;
      view.initial?.destroy();
      view.initial = null;
    }
  }

  /**
   * An isometric figure: the image whole, in its own proportion, with no frame or base; a selected one gets
   * thin gold corner brackets around the image.
   */
  private drawFigure(view: ITokenView, selected: boolean): void {
    const { data } = view;
    const { halfWidth, halfHeight } = this.board.extentsOf(view);
    view.shadow.clear();
    view.base.clear();
    view.ring.clear();
    if (selected) {
      const pad = Math.max(4, data.size * 0.04);
      const arm = Math.min(halfWidth, halfHeight) * FIGURE_BRACKET_RATIO;
      const left = -halfWidth - pad;
      const right = halfWidth + pad;
      const top = -halfHeight - pad;
      const bottom = halfHeight + pad;
      for (const [x, y, dx, dy] of [
        [left, top, 1, 1],
        [right, top, -1, 1],
        [left, bottom, 1, -1],
        [right, bottom, -1, -1],
      ] as const) {
        view.ring
          .moveTo(x + dx * arm, y)
          .lineTo(x, y)
          .lineTo(x, y + dy * arm);
      }
      view.ring.stroke({
        width: Math.max(2, data.size * 0.02),
        color: ARENA_COLORS.gold400,
        cap: "square",
      });
    }
    if (view.portrait) {
      view.portrait.width = halfWidth * 2;
      view.portrait.height = halfHeight * 2;
      view.initial?.destroy();
      view.initial = null;
    }
  }

  scaleLabel(view: ITokenView): void {
    const fontSize = Number(view.label.style.fontSize) || ARENA_LABEL_MIN_SCREEN_PX;
    view.label.scale.set(labelScale(fontSize, this.board.camera.scale) / view.screenScale);
    view.fittedScale = this.board.camera.scale;
  }

  /** Keeps the party token readable when the camera is far and small when it is close. */
  fitPartyScreen(view: ITokenView): void {
    const screen = view.data.size * this.board.camera.scale;
    const fitted = Math.min(Math.max(screen, ARENA_PARTY_SCREEN.min), ARENA_PARTY_SCREEN.max);
    view.screenScale = screen > 0 ? fitted / screen : 1;
    view.container.scale.set(view.screenScale);
  }
}
