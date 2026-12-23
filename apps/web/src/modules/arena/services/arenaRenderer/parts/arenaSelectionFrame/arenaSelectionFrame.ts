import { Graphics } from "pixi.js";

import {
  ARENA_FRAME_PADDING,
  ARENA_HANDLE_SIZE,
  RESIZE_CORNERS,
  ARENA_COLORS,
  ARENA_LABEL_GAP,
} from "../../arenaRenderer.constants";
import type { ArenaBoard } from "../arenaBoard";

/**
 * The frame around the selected tokens and its corner handles.
 */
export class ArenaSelectionFrame {
  readonly outline = new Graphics();
  readonly handles: Graphics[] = [];
  private resizable = false;

  constructor(private readonly board: ArenaBoard) {
    for (const corner of RESIZE_CORNERS) {
      const handle = new Graphics()
        .rect(-ARENA_HANDLE_SIZE / 2, -ARENA_HANDLE_SIZE / 2, ARENA_HANDLE_SIZE, ARENA_HANDLE_SIZE)
        .fill({ color: ARENA_COLORS.gold400 })
        .stroke({ width: 1, color: ARENA_COLORS.black });
      handle.eventMode = "static";
      handle.cursor = corner.cursor;
      handle.visible = false;
      this.handles.push(handle);
    }
  }

  setResizable = (resizable: boolean): void => {
    if (this.resizable === resizable) return;
    this.resizable = resizable;
    this.board.invalidate();
  };

  selectionBox(): { left: number; top: number; right: number; bottom: number } | null {
    let box: { left: number; top: number; right: number; bottom: number } | null = null;
    for (const id of this.board.selection) {
      const view = this.board.tokens.get(id);
      if (!view) continue;
      const { halfWidth, halfHeight } = this.board.extentsOf(view);
      const labelHeight = ARENA_LABEL_GAP + view.label.height;
      const barsHeight = view.bars.height;
      const { x, y } = view.display;
      box = box
        ? {
            left: Math.min(box.left, x - halfWidth),
            top: Math.min(box.top, y - halfHeight - barsHeight),
            right: Math.max(box.right, x + halfWidth),
            bottom: Math.max(box.bottom, y + halfHeight + labelHeight),
          }
        : {
            left: x - halfWidth,
            top: y - halfHeight - barsHeight,
            right: x + halfWidth,
            bottom: y + halfHeight + labelHeight,
          };
    }
    return box;
  }

  drawSelectionFrame(): void {
    const box = this.resizable ? this.selectionBox() : null;
    this.outline.clear();
    for (const handle of this.handles) handle.visible = box !== null;
    if (!box) return;
    const { scale, x, y } = this.board.camera;
    const left = box.left * scale + x - ARENA_FRAME_PADDING;
    const top = box.top * scale + y - ARENA_FRAME_PADDING;
    const right = box.right * scale + x + ARENA_FRAME_PADDING;
    const bottom = box.bottom * scale + y + ARENA_FRAME_PADDING;
    this.outline
      .rect(left, top, right - left, bottom - top)
      .stroke({ width: 1, color: ARENA_COLORS.gold400, alpha: 0.7 });
    RESIZE_CORNERS.forEach((corner, index) => {
      this.handles[index]?.position.set(corner.x ? right : left, corner.y ? bottom : top);
    });
  }
}
