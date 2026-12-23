import { ImageSource, Texture } from "pixi.js";

import { loadAsset } from "@/core/services/assets";
import { fetchMediaBlob } from "@/core/services/http";

import { ARENA_PORTRAIT_CUT } from "../../arenaRenderer.constants";
import type { ILoadedTexture } from "../../arenaRenderer.types";
import { fitTextureSize } from "../../arenaRenderer.utils";

/**
 * Decodes an image from the API into a GPU texture no larger than `maxSize` (old cards stop at 4096), keeping
 * the original size so coordinates stay in pixels of the original image.
 */
export async function loadTexture(url: string, maxSize: number): Promise<ILoadedTexture<Texture>> {
  const blob = await fetchMediaBlob(url);
  const original = await createImageBitmap(blob);
  const { width, height } = original;
  const target = fitTextureSize(width, height, maxSize);
  if (!target.scaled) {
    try {
      return { texture: Texture.from(original, true), width, height };
    } catch (error) {
      original.close();
      throw error;
    }
  }
  try {
    const bitmap = await createImageBitmap(original, {
      resizeWidth: target.width,
      resizeHeight: target.height,
      resizeQuality: "high",
    });
    return { texture: Texture.from(bitmap, true), width, height };
  } finally {
    original.close();
  }
}

/**
 * Decodes a token image straight at its texture size (one decode, the longest side at most `maxSide`): only
 * the proportion matters for a token, never the original size.
 */
export async function loadTokenTexture(url: string, maxSide: number): Promise<Texture> {
  const blob = await fetchMediaBlob(url);
  const wide = await createImageBitmap(blob, { resizeWidth: maxSide, resizeQuality: "high" });
  if (wide.height <= maxSide) {
    try {
      return Texture.from(wide, true);
    } catch (error) {
      wide.close();
      throw error;
    }
  }
  try {
    const fitted = await createImageBitmap(wide, {
      resizeWidth: Math.max(1, Math.round((maxSide * wide.width) / wide.height)),
      resizeHeight: maxSide,
      resizeQuality: "high",
    });
    return Texture.from(fitted, true);
  } finally {
    wide.close();
  }
}

/**
 * A round portrait: the image cut in a circle once, into its own texture, instead of masking the token on every frame
 * (each mask is a separate pass on the GPU). The cut hides under the ring.
 */
export async function loadPortraitTexture(url: string, maxSide: number): Promise<Texture> {
  const blob = await fetchMediaBlob(url);
  const image = await createImageBitmap(blob, {
    resizeWidth: maxSide,
    resizeHeight: maxSide,
    resizeQuality: "high",
  });
  try {
    const canvas = document.createElement("canvas");
    canvas.width = maxSide;
    canvas.height = maxSide;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D indisponível");
    context.beginPath();
    context.arc(maxSide / 2, maxSide / 2, maxSide * ARENA_PORTRAIT_CUT, 0, Math.PI * 2);
    context.clip();
    context.drawImage(image, 0, 0);
    return Texture.from(await createImageBitmap(canvas), true);
  } finally {
    image.close();
  }
}

/**
 * Decodes a fixed image of the app (the world map) from the bytes the asset loader already downloaded for the
 * loading screen, no larger than `maxSize`. The texture keeps mipmaps, so the map stays crisp (not grainy) when the
 * camera pulls back to the whole world.
 */
export async function loadStaticTexture(
  url: string,
  maxSize: number,
): Promise<ILoadedTexture<Texture>> {
  const blob = await loadAsset(url);
  const original = await createImageBitmap(blob);
  const { width, height } = original;
  const target = fitTextureSize(width, height, maxSize);
  let bitmap = original;
  if (target.scaled) {
    try {
      bitmap = await createImageBitmap(original, {
        resizeWidth: target.width,
        resizeHeight: target.height,
        resizeQuality: "high",
      });
    } finally {
      original.close();
    }
  }
  try {
    const source = new ImageSource({
      resource: bitmap,
      autoGenerateMipmaps: true,
      scaleMode: "linear",
      mipmapFilter: "linear",
      maxAnisotropy: 8,
    });
    return { texture: new Texture({ source }), width, height };
  } catch (error) {
    bitmap.close();
    throw error;
  }
}

/**
 * Destroys a texture and closes the decoded bitmap behind it (Pixi only drops its reference, leaving the
 * memory of a large map until the garbage collector runs).
 */
export function destroyTexture(texture: Texture | null | undefined): void {
  if (!texture) return;
  const resource: unknown = texture.source.resource;
  texture.destroy(true);
  if (typeof ImageBitmap !== "undefined" && resource instanceof ImageBitmap) resource.close();
}
