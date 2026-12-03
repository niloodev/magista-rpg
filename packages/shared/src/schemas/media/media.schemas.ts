import { z } from "zod";

import {
  ARENA_MAP_MAX_BYTES,
  ARENA_MAP_MAX_PIXELS,
  ARENA_MAP_MAX_SIDE,
  ARENA_TOKEN_IMAGE_MAX_SIDE,
} from "../arena/arena.schemas";
import { CHARACTER_IMAGE_MAX_SIDE } from "../character/character.schemas";
import { folderSchema } from "../library/library.schemas";

export const IMAGE_NAME_MAX_LENGTH = 80;

/** Largest file the GM sends straight to the image library (the same as a scene map). */
export const IMAGE_LIBRARY_MAX_BYTES = ARENA_MAP_MAX_BYTES;

export const IMAGE_LIBRARY_FIELD = "file";

export const IMAGE_LIBRARY_ITEM_KINDS = ["folder", "image"] as const;

/** Where a library image can be used; each use has its own size limits. */
export const IMAGE_USES = ["avatar", "art", "figure", "token", "map", "journal"] as const;

/** Places that point to an image (what blocks deleting it). */
export const IMAGE_USAGE_KINDS = ["avatar", "art", "figure", "map", "token", "journal"] as const;

export const imageIdSchema = z.uuid();

export const imageUseSchema = z.enum(IMAGE_USES);

const imageNameSchema = z.string().trim().min(1).max(IMAGE_NAME_MAX_LENGTH);

export const libraryImageSchema = z.object({
  id: z.string(),
  name: z.string(),
  folderId: z.string().nullable(),
  position: z.number().int(),
  url: z.string(),
  /** Small version (256 px WebP) for grids and rows. */
  thumbUrl: z.string().nullable(),
  /** Version of big images for looking at them (2560 px WebP); null when the full image is that small. */
  displayUrl: z.string().nullable(),
  width: z.number().int(),
  height: z.number().int(),
  bytes: z.number().int(),
  contentType: z.string(),
  createdAt: z.string(),
  /** How many sheets, scenes and tokens point to the image. */
  usageCount: z.number().int().nonnegative(),
});

export const imageLibrarySchema = z.object({
  images: z.array(libraryImageSchema),
  folders: z.array(folderSchema),
});

export const imageUsageSchema = z.object({
  kind: z.enum(IMAGE_USAGE_KINDS),
  label: z.string(),
});

export const imageUploadResultSchema = z.object({
  image: libraryImageSchema,
  /** The same file was already in the library (it keeps its name and folder). */
  existing: z.boolean(),
});

export const uploadImageQuerySchema = z.object({
  folderId: imageIdSchema.nullable().default(null),
});

export const renameImageInputSchema = z.object({ name: imageNameSchema });

export const moveImageLibraryItemInputSchema = z.object({
  kind: z.enum(IMAGE_LIBRARY_ITEM_KINDS),
  id: imageIdSchema,
  parentId: imageIdSchema.nullable(),
  index: z.number().int().min(0).max(100_000),
});

/** Most images moved at once. */
export const IMAGE_MOVE_BATCH_MAX = 200;

export const moveImagesInputSchema = z.object({
  ids: z.array(imageIdSchema).min(1).max(IMAGE_MOVE_BATCH_MAX),
  folderId: imageIdSchema.nullable(),
});

/** Body of the routes that point a sheet, scene or token to an image already in the library. */
export const useImageInputSchema = z.object({ assetId: imageIdSchema });

/** Largest side (and pixel count, for maps) each use accepts. */
export const IMAGE_USE_LIMITS: Record<
  (typeof IMAGE_USES)[number],
  { maxSide: number; maxPixels: number | null; label: string }
> = {
  avatar: { maxSide: CHARACTER_IMAGE_MAX_SIDE, maxPixels: null, label: "avatar" },
  art: { maxSide: CHARACTER_IMAGE_MAX_SIDE, maxPixels: null, label: "arte" },
  figure: { maxSide: CHARACTER_IMAGE_MAX_SIDE, maxPixels: null, label: "token isométrico" },
  token: { maxSide: ARENA_TOKEN_IMAGE_MAX_SIDE, maxPixels: null, label: "token" },
  map: { maxSide: ARENA_MAP_MAX_SIDE, maxPixels: ARENA_MAP_MAX_PIXELS, label: "mapa" },
  journal: { maxSide: ARENA_MAP_MAX_SIDE, maxPixels: ARENA_MAP_MAX_PIXELS, label: "documento" },
};
