import { Sprite, type Texture } from "pixi.js";

import { ARENA_TOKEN_TEXTURE_SIZE, ARENA_FIGURE_TEXTURE_SIZE } from "../../arenaRenderer.constants";
import type { ITokenView, ArenaBoard } from "../arenaBoard";
import { loadTokenTexture, loadPortraitTexture, destroyTexture } from "../arenaTextures";
import type { ArenaTokenPainter } from "../arenaTokenPainter";

/**
 * The images of the tokens: one texture per image and style, shared by the tokens that use it and freed when none
 * does.
 */
export class ArenaPortraits {
  private readonly portraits = new Map<string, Promise<Texture | null>>();

  constructor(
    private readonly board: ArenaBoard,
    private readonly painter: ArenaTokenPainter,
  ) {}

  /**
   * Frees the portrait textures no token on the board uses anymore (another scene, a replaced image), so the
   * GPU memory follows the tokens on screen instead of growing for the whole session.
   */
  prunePortraits(): void {
    const used = new Set<string>();
    for (const view of this.board.tokens.values()) {
      const key = this.portraitKey(view);
      if (key) used.add(key);
    }
    for (const [key, pending] of this.portraits) {
      if (used.has(key)) continue;
      this.portraits.delete(key);
      void pending.then((texture) => destroyTexture(texture));
    }
  }

  resetPortrait(view: ITokenView): void {
    view.portrait?.destroy();
    view.portrait = null;
    view.aspect = null;
    view.drawnKey = "";
    void this.attachPortrait(view);
  }

  /** Largest texture side of a token image: figures keep more detail, except in the lite mode. */
  private portraitSide(view: ITokenView): number {
    return view.data.style === "figure" && !this.board.options.lite
      ? ARENA_FIGURE_TEXTURE_SIZE
      : ARENA_TOKEN_TEXTURE_SIZE;
  }

  /** Cache key of a token image: the same URL in another style is another texture (a circle or the whole image). */
  private portraitKey(view: ITokenView): string | null {
    return view.data.imageUrl ? `${view.data.style}|${view.data.imageUrl}` : null;
  }

  async attachPortrait(view: ITokenView): Promise<void> {
    const url = view.data.imageUrl;
    const key = this.portraitKey(view);
    if (!url || !key) return;
    let pending = this.portraits.get(key);
    if (!pending) {
      const load = view.data.style === "figure" ? loadTokenTexture : loadPortraitTexture;
      const loading: Promise<Texture | null> = load(url, this.portraitSide(view)).catch(() => {
        if (this.portraits.get(key) === loading) this.portraits.delete(key);
        return null;
      });
      pending = loading;
      this.portraits.set(key, pending);
    }
    const texture = await pending;
    if (
      !texture ||
      this.board.destroyed ||
      view.container.destroyed ||
      this.portraitKey(view) !== key
    )
      return;
    if (this.portraits.get(key) !== pending) {
      void this.attachPortrait(view);
      return;
    }
    view.portrait?.destroy();
    view.portrait = new Sprite(texture);
    view.portrait.anchor.set(0.5);
    view.aspect = texture.height > 0 ? texture.width / texture.height : null;
    view.container.addChildAt(view.portrait, view.container.getChildIndex(view.ring));
    view.drawnKey = "";
    this.painter.drawToken(view);
    this.board.invalidate();
  }

  destroy(): void {
    for (const pending of this.portraits.values())
      void pending.then((texture) => destroyTexture(texture));
    this.portraits.clear();
  }
}
