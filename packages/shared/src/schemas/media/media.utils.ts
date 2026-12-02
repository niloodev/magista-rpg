import { IMAGE_NAME_MAX_LENGTH, IMAGE_USE_LIMITS } from "./media.schemas";
import type { IImageSize, ImageUse } from "./media.types";

const FALLBACK_IMAGE_NAME = "Imagem";

/**
 * Why an image cannot be used for `use` (too large for it), or null when it fits.
 */
export function imageUseIssue(size: IImageSize, use: ImageUse): string | null {
  const limit = IMAGE_USE_LIMITS[use];
  if (size.width > limit.maxSide || size.height > limit.maxSide)
    return `Grande demais para ${limit.label} (até ${limit.maxSide.toLocaleString("pt-BR")} px de lado).`;
  if (limit.maxPixels !== null && size.width * size.height > limit.maxPixels)
    return `Grande demais para ${limit.label} (até ${Math.round(limit.maxPixels / 1_000_000)} megapixels).`;
  return null;
}

/**
 * True when the image fits the size limits of `use`.
 */
export function imageFitsUse(size: IImageSize, use: ImageUse): boolean {
  return imageUseIssue(size, use) === null;
}

/**
 * Turns an uploaded file name into a library name: no extension, separators as spaces, trimmed to the limit.
 */
export function imageNameFromFile(fileName: string | null | undefined): string {
  const base = (fileName ?? "")
    .replace(/^.*[\\/]/, "")
    .replace(/\.[a-z0-9]{1,5}$/i, "")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (base || FALLBACK_IMAGE_NAME).slice(0, IMAGE_NAME_MAX_LENGTH).trim();
}

/**
 * Library name of an image uploaded for a sheet, scene or token ("Talis · avatar").
 */
export function contextImageName(owner: string, use: string): string {
  const name = `${owner.trim() || FALLBACK_IMAGE_NAME} · ${use}`;
  return name.slice(0, IMAGE_NAME_MAX_LENGTH).trim();
}
